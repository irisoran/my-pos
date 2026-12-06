-- 1/11 جلسات الموظفين + دوال الصلاحيات
create table public.employee_sessions (
  token uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id) on delete cascade,
  expires_at timestamptz not null default now() + interval '12 hours'
);
alter table public.employee_sessions enable row level security;
revoke all on public.employee_sessions from anon, authenticated;

create or replace function public.pos_emp() returns public.employees
language sql stable security definer set search_path = public as $$
  select e.* from employee_sessions s join employees e on e.id = s.employee_id
  where s.token = nullif(current_setting('request.headers', true)::json->>'x-pos-token', '')::uuid
    and s.expires_at > now() and e.is_active limit 1
$$;

create or replace function public.pos_is_manager() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('general_manager','branch_manager') from pos_emp()), false)
$$;

create or replace function public.pos_is_gm() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'general_manager' from pos_emp()), false)
$$;
