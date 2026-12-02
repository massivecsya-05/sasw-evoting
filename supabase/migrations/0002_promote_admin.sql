insert into public.admins (user_id, email)
select id, email
from auth.users
where id = '21607d81-4e56-4509-ae27-e28675183b22'
on conflict (user_id) do update
set email = excluded.email;
