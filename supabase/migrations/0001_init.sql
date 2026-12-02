-- SASW Elections — DMI LL Campus
-- Schema, row-level security, and secure ballot functions.
-- Run this in the Supabase SQL editor (or via `supabase db push`).

create extension if not exists pgcrypto with schema extensions;

-- ─────────────────────────────────────────────────────────────
-- Tables
-- ─────────────────────────────────────────────────────────────

create table if not exists public.elections (
  id               uuid primary key default gen_random_uuid(),
  title            text not null,
  subtitle         text,
  description      text,
  status           text not null default 'draft'
                     check (status in ('draft', 'open', 'closed')),
  opens_at         timestamptz,
  closes_at        timestamptz,
  results_published boolean not null default false,
  created_at       timestamptz not null default now()
);

create table if not exists public.positions (
  id          uuid primary key default gen_random_uuid(),
  election_id uuid not null references public.elections(id) on delete cascade,
  title       text not null,
  description text,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);

create table if not exists public.candidates (
  id          uuid primary key default gen_random_uuid(),
  position_id uuid not null references public.positions(id) on delete cascade,
  name        text not null,
  manifesto   text,
  photo_url   text,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);

create table if not exists public.voters (
  id           uuid primary key default gen_random_uuid(),
  election_id  uuid not null references public.elections(id) on delete cascade,
  username     text not null,
  display_name text not null,
  phone        text,
  code_hash    text,
  has_voted    boolean not null default false,
  voted_at     timestamptz,
  created_at   timestamptz not null default now(),
  constraint voters_username_unique unique (election_id, username)
);
create unique index if not exists voters_username_lower_idx
  on public.voters (election_id, lower(username));

create table if not exists public.votes (
  id           uuid primary key default gen_random_uuid(),
  election_id  uuid not null references public.elections(id) on delete cascade,
  position_id  uuid not null references public.positions(id) on delete cascade,
  candidate_id uuid not null references public.candidates(id) on delete cascade,
  voter_id     uuid not null references public.voters(id) on delete cascade,
  created_at   timestamptz not null default now(),
  constraint votes_one_per_position unique (voter_id, position_id)
);

create table if not exists public.admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text,
  created_at timestamptz not null default now()
);

create index if not exists positions_election_idx on public.positions (election_id);
create index if not exists candidates_position_idx on public.candidates (position_id);
create index if not exists voters_election_idx on public.voters (election_id);
create index if not exists votes_election_idx on public.votes (election_id);
create index if not exists votes_candidate_idx on public.votes (candidate_id);

-- ─────────────────────────────────────────────────────────────
-- Helpers
-- ─────────────────────────────────────────────────────────────

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admins a where a.user_id = auth.uid()
  );
$$;

create or replace function public.is_election_open(p_election uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.elections e
    where e.id = p_election
      and e.status = 'open'
      and (e.opens_at is null or now() >= e.opens_at)
      and (e.closes_at is null or now() <= e.closes_at)
  );
$$;

-- ─────────────────────────────────────────────────────────────
-- Voter-facing functions (called with the anon key)
-- ─────────────────────────────────────────────────────────────

-- Verify a username + code without marking the voter as having voted.
create or replace function public.validate_voter(
  p_election uuid,
  p_username text,
  p_code     text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v public.voters;
begin
  if not public.is_election_open(p_election) then
    return jsonb_build_object('ok', false, 'error', 'ELECTION_CLOSED');
  end if;

  select * into v
  from public.voters
  where election_id = p_election
    and lower(username) = lower(btrim(p_username));

  if not found then
    return jsonb_build_object('ok', false, 'error', 'INVALID');
  end if;
  if v.code_hash is null then
    return jsonb_build_object('ok', false, 'error', 'NO_CODE');
  end if;
  if v.code_hash <> encode(digest(upper(btrim(p_code)), 'sha256'), 'hex') then
    return jsonb_build_object('ok', false, 'error', 'INVALID');
  end if;
  if v.has_voted then
    return jsonb_build_object('ok', false, 'error', 'ALREADY_VOTED');
  end if;

  return jsonb_build_object(
    'ok', true,
    'display_name', v.display_name
  );
end;
$$;

-- Validate credentials and atomically record one ballot (all positions).
-- p_selections is a JSON object: { "<position_id>": "<candidate_id>", ... }
create or replace function public.submit_ballot(
  p_election   uuid,
  p_username   text,
  p_code       text,
  p_selections jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v        public.voters;
  receipt  text;
begin
  if not public.is_election_open(p_election) then
    return jsonb_build_object('ok', false, 'error', 'ELECTION_CLOSED');
  end if;

  -- Lock the voter row so two requests cannot both succeed.
  select * into v
  from public.voters
  where election_id = p_election
    and lower(username) = lower(btrim(p_username))
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'INVALID');
  end if;
  if v.code_hash is null then
    return jsonb_build_object('ok', false, 'error', 'NO_CODE');
  end if;
  if v.code_hash <> encode(digest(upper(btrim(p_code)), 'sha256'), 'hex') then
    return jsonb_build_object('ok', false, 'error', 'INVALID');
  end if;
  if v.has_voted then
    return jsonb_build_object('ok', false, 'error', 'ALREADY_VOTED');
  end if;

  if p_selections is null or jsonb_typeof(p_selections) <> 'object' then
    return jsonb_build_object('ok', false, 'error', 'BAD_BALLOT');
  end if;

  begin
    -- Every selection must point to a real candidate under this election.
    if exists (
      select 1
      from jsonb_each_text(p_selections) s
      where not exists (
        select 1
        from public.candidates c
        join public.positions p on p.id = c.position_id
        where c.id = (s.value)::uuid
          and p.id = (s.key)::uuid
          and p.election_id = p_election
      )
    ) then
      return jsonb_build_object('ok', false, 'error', 'BAD_SELECTION');
    end if;

    insert into public.votes (election_id, position_id, candidate_id, voter_id)
    select p_election, p.id, c.id, v.id
    from jsonb_each_text(p_selections) s
    join public.positions p
      on p.id = (s.key)::uuid and p.election_id = p_election
    join public.candidates c
      on c.id = (s.value)::uuid and c.position_id = p.id;
  exception when others then
    return jsonb_build_object('ok', false, 'error', 'BAD_SELECTION');
  end;

  update public.voters
  set has_voted = true, voted_at = now()
  where id = v.id;

  receipt := upper(substr(encode(gen_random_bytes(4), 'hex'), 1, 8));

  return jsonb_build_object(
    'ok', true,
    'receipt', receipt,
    'voted_at', now()
  );
end;
$$;

-- Published results (public). Raises until an admin publishes.
create or replace function public.get_results(p_election uuid)
returns table (
  position_id     uuid,
  position_title  text,
  position_sort   int,
  candidate_id    uuid,
  candidate_name  text,
  photo_url       text,
  vote_count      bigint,
  candidate_sort  int
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.elections e
    where e.id = p_election and e.results_published
  ) then
    raise exception 'RESULTS_NOT_PUBLISHED';
  end if;

  return query
    select p.id, p.title, p.sort_order,
           c.id, c.name, c.photo_url,
           count(v.id)::bigint, c.sort_order
    from public.positions p
    join public.candidates c on c.position_id = p.id
    left join public.votes v on v.candidate_id = c.id
    where p.election_id = p_election
    group by p.id, p.title, p.sort_order, c.id, c.name, c.photo_url, c.sort_order
    order by p.sort_order, c.sort_order;
end;
$$;

-- ─────────────────────────────────────────────────────────────
-- Admin-only functions
-- ─────────────────────────────────────────────────────────────

-- Generate a one-time code for every voter that has none.
-- Returns the plaintext codes ONCE; only hashes are stored.
create or replace function public.admin_generate_codes(p_election uuid)
returns table (
  voter_id     uuid,
  username     text,
  display_name text,
  code         text
)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  r         record;
  alphabet  text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  generated text;
  attempt   int;
begin
  if not public.is_admin() then
    raise exception 'NOT_AUTHORIZED';
  end if;

  for r in
    select v.id, v.username, v.display_name
    from public.voters v
    where v.election_id = p_election and v.code_hash is null
    order by v.created_at
  loop
    attempt := 0;
    loop
      generated := '';
      for i in 1..8 loop
        generated := generated ||
          substr(alphabet, 1 + (get_byte(gen_random_bytes(1), 0) % length(alphabet)), 1);
      end loop;
      exit when not exists (
        select 1 from public.voters v2
        where v2.election_id = p_election
          and v2.code_hash = encode(digest(generated, 'sha256'), 'hex')
      );
      attempt := attempt + 1;
      if attempt > 25 then
        raise exception 'CODE_GENERATION_FAILED';
      end if;
    end loop;

    update public.voters
    set code_hash = encode(digest(generated, 'sha256'), 'hex')
    where id = r.id;

    voter_id := r.id;
    username := r.username;
    display_name := r.display_name;
    code := generated;
    return next;
  end loop;
end;
$$;

-- Live results for admins (works before publishing).
create or replace function public.admin_results(p_election uuid)
returns table (
  position_id     uuid,
  position_title  text,
  position_sort   int,
  candidate_id    uuid,
  candidate_name  text,
  photo_url       text,
  vote_count      bigint,
  candidate_sort  int
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'NOT_AUTHORIZED';
  end if;

  return query
    select p.id, p.title, p.sort_order,
           c.id, c.name, c.photo_url,
           count(v.id)::bigint, c.sort_order
    from public.positions p
    join public.candidates c on c.position_id = p.id
    left join public.votes v on v.candidate_id = c.id
    where p.election_id = p_election
    group by p.id, p.title, p.sort_order, c.id, c.name, c.photo_url, c.sort_order
    order by p.sort_order, c.sort_order;
end;
$$;

-- ─────────────────────────────────────────────────────────────
-- Grants
-- ─────────────────────────────────────────────────────────────

grant usage on schema public to anon, authenticated;

grant select on public.elections, public.positions, public.candidates to anon, authenticated;
grant select, insert, update, delete on public.elections, public.positions, public.candidates to authenticated;
grant select, insert, update, delete on public.voters, public.votes to authenticated;
grant select on public.admins to authenticated;

revoke all on function public.validate_voter(uuid, text, text) from public;
revoke all on function public.submit_ballot(uuid, text, text, jsonb) from public;
revoke all on function public.get_results(uuid) from public;
revoke all on function public.admin_generate_codes(uuid) from public;
revoke all on function public.admin_results(uuid) from public;

grant execute on function public.validate_voter(uuid, text, text) to anon, authenticated;
grant execute on function public.submit_ballot(uuid, text, text, jsonb) to anon, authenticated;
grant execute on function public.get_results(uuid) to anon, authenticated;
grant execute on function public.admin_generate_codes(uuid) to authenticated;
grant execute on function public.admin_results(uuid) to authenticated;
grant execute on function public.is_admin() to authenticated;

-- ─────────────────────────────────────────────────────────────
-- Row-level security
-- ─────────────────────────────────────────────────────────────

alter table public.elections  enable row level security;
alter table public.positions  enable row level security;
alter table public.candidates enable row level security;
alter table public.voters     enable row level security;
alter table public.votes      enable row level security;
alter table public.admins     enable row level security;

-- Elections: public can read non-draft elections; admins manage all.
drop policy if exists elections_public_read on public.elections;
create policy elections_public_read on public.elections
  for select using (status <> 'draft' or public.is_admin());

drop policy if exists elections_admin_write on public.elections;
create policy elections_admin_write on public.elections
  for all using (public.is_admin()) with check (public.is_admin());

-- Positions: readable only when their election is public; admins manage all.
drop policy if exists positions_public_read on public.positions;
create policy positions_public_read on public.positions
  for select using (
    exists (
      select 1 from public.elections e
      where e.id = positions.election_id
        and (e.status <> 'draft' or public.is_admin())
    )
  );

drop policy if exists positions_admin_write on public.positions;
create policy positions_admin_write on public.positions
  for all using (public.is_admin()) with check (public.is_admin());

-- Candidates: same visibility rule as positions.
drop policy if exists candidates_public_read on public.candidates;
create policy candidates_public_read on public.candidates
  for select using (
    exists (
      select 1
      from public.positions p
      join public.elections e on e.id = p.election_id
      where p.id = candidates.position_id
        and (e.status <> 'draft' or public.is_admin())
    )
  );

drop policy if exists candidates_admin_write on public.candidates;
create policy candidates_admin_write on public.candidates
  for all using (public.is_admin()) with check (public.is_admin());

-- Voters: admin only. Ballot submission happens via security-definer fns.
drop policy if exists voters_admin_all on public.voters;
create policy voters_admin_all on public.voters
  for all using (public.is_admin()) with check (public.is_admin());

-- Votes: admin read only. Inserts happen inside submit_ballot().
drop policy if exists votes_admin_read on public.votes;
create policy votes_admin_read on public.votes
  for select using (public.is_admin());

-- Admins: a user may read their own admin row; admins read all.
drop policy if exists admins_self_read on public.admins;
create policy admins_self_read on public.admins
  for select using (user_id = auth.uid() or public.is_admin());
