-- Demo seed for local testing — NOT for the real election.
-- Replace candidates/voters with the real roster, or skip this file entirely.
--
-- Demo voter logins (username / code):
--   sasw001 / DEMO0001
--   sasw002 / DEMO0002
--   sasw003 / DEMO0003
--   sasw004 / DEMO0004

insert into public.elections (id, title, subtitle, description, status, opens_at, closes_at, results_published)
values (
  '11111111-1111-1111-1111-111111111101',
  'SASW General Election 2026',
  'Student Association of Social Workers · DMI LL Campus',
  'Elect the executive committee that will represent social work students for the 2026 academic year. One student, one ballot.',
  'open',
  now() - interval '1 day',
  now() + interval '14 days',
  false
)
on conflict (id) do nothing;

insert into public.positions (id, election_id, title, description, sort_order) values
  ('22222222-2222-2222-2222-222222222201', '11111111-1111-1111-1111-111111111101', 'President', 'Leads the association and represents students to the faculty.', 1),
  ('22222222-2222-2222-2222-222222222202', '11111111-1111-1111-1111-111111111101', 'Vice President', 'Supports the president and coordinates committees.', 2),
  ('22222222-2222-2222-2222-222222222203', '11111111-1111-1111-1111-111111111101', 'Secretary General', 'Keeps records, minutes and official correspondence.', 3),
  ('22222222-2222-2222-2222-222222222204', '11111111-1111-1111-1111-111111111101', 'Treasurer', 'Oversees the association finances and budgets.', 4)
on conflict (id) do nothing;

insert into public.candidates (id, position_id, name, manifesto, sort_order) values
  ('33333333-3333-3333-3333-333333333301', '22222222-2222-2222-2222-222222222201', 'Thandiwe Banda', 'Stronger student welfare, transparent leadership, and a voice for every year group.', 1),
  ('33333333-3333-3333-3333-333333333302', '22222222-2222-2222-2222-222222222201', 'Chisomo Mwale', 'Bridging students and faculty through regular open forums and clear communication.', 2),
  ('33333333-3333-3333-3333-333333333303', '22222222-2222-2222-2222-222222222201', 'Limbani Phiri', 'Practical support for field placements, study groups and career readiness.', 3),
  ('33333333-3333-3333-3333-333333333304', '22222222-2222-2222-2222-222222222202', 'Grace Kamanga', 'Organised, dependable and ready to support every committee.', 1),
  ('33333333-3333-3333-3333-333333333305', '22222222-2222-2222-2222-222222222202', 'Yamikani Nkhoma', 'Building teamwork across class reps and the executive.', 2),
  ('33333333-3333-3333-3333-333333333306', '22222222-2222-2222-2222-222222222203', 'Mphatso Zulu', 'Accurate records and timely communication for the whole association.', 1),
  ('33333333-3333-3333-3333-333333333307', '22222222-2222-2222-2222-222222222203', 'Tadala Gondwe', 'Clear minutes, accessible notices and an open information desk.', 2),
  ('33333333-3333-3333-3333-333333333308', '22222222-2222-2222-2222-222222222204', 'Ruth Msiska', 'Honest budgeting and value for every kwacha raised.', 1),
  ('33333333-3333-3333-3333-333333333309', '22222222-2222-2222-2222-222222222204', 'Daniel Chirwa', 'Transparent accounts and stronger fundraising for student activities.', 2)
on conflict (id) do nothing;

insert into public.voters (id, election_id, username, display_name, phone, code_hash) values
  ('44444444-4444-4444-4444-444444444401', '11111111-1111-1111-1111-111111111101', 'sasw001', 'Demo Voter One', null, encode(extensions.digest('DEMO0001', 'sha256'), 'hex')),
  ('44444444-4444-4444-4444-444444444402', '11111111-1111-1111-1111-111111111101', 'sasw002', 'Demo Voter Two', null, encode(extensions.digest('DEMO0002', 'sha256'), 'hex')),
  ('44444444-4444-4444-4444-444444444403', '11111111-1111-1111-1111-111111111101', 'sasw003', 'Demo Voter Three', null, encode(extensions.digest('DEMO0003', 'sha256'), 'hex')),
  ('44444444-4444-4444-4444-444444444404', '11111111-1111-1111-1111-111111111101', 'sasw004', 'Demo Voter Four', null, encode(extensions.digest('DEMO0004', 'sha256'), 'hex'))
on conflict (id) do nothing;

-- Promote the association administrator account.
insert into public.admins (user_id, email)
select id, email
from auth.users
where id = '21607d81-4e56-4509-ae27-e28675183b22'
on conflict (user_id) do update
set email = excluded.email;
