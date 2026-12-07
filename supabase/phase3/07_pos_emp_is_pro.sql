-- 7/27 جلسة الموظف مقيّدة بالمتجر + دالة is_pro()
create or replace function public.pos_emp() returns public.employees
language sql stable security definer set search_path = public as $$
  select e.* from employee_sessions s join employees e on e.id = s.employee_id
  where s.token = nullif(current_setting('request.headers', true)::json->>'x-pos-token', '')::uuid
    and s.expires_at > now() and e.is_active and e.user_id = auth.uid() limit 1
$$;

create or replace function public.is_pro() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from settings where user_id = auth.uid() and plan = 'pro'
    and (plan_expires_at is null or plan_expires_at > now()))
$$;
grant execute on function public.is_pro() to authenticated;
