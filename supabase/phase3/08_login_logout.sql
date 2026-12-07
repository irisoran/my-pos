-- 8/27 الدخول بـ PIN داخل المتجر فقط (+ علامة تغيير PIN الافتراضي)
create or replace function public.login_with_pin(p_branch_id uuid, p_pin text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v_emp employees%rowtype; v_token uuid;
begin
  if not exists (select 1 from branches where id = p_branch_id and user_id = auth.uid()) then return null; end if;
  select * into v_emp from employees
   where user_id = auth.uid() and is_active and crypt(p_pin, pin_hash) = pin_hash
     and (role = 'general_manager' or branch_id = p_branch_id) limit 1;
  if not found then return null; end if;
  delete from employee_sessions where expires_at < now();
  insert into employee_sessions (employee_id) values (v_emp.id) returning token into v_token;
  insert into attendance_logs (employee_id, branch_id) values (v_emp.id, p_branch_id)
  on conflict (employee_id) where clock_out is null do nothing;
  return jsonb_build_object('id', v_emp.id, 'full_name', v_emp.full_name, 'role', v_emp.role,
    'branch_id', p_branch_id, 'token', v_token, 'must_change_pin', v_emp.must_change_pin);
end $$;

create or replace function public.logout_employee(p_employee_id uuid) returns void
language sql security definer set search_path = public as $$
  update attendance_logs set clock_out = now() where employee_id = p_employee_id
    and clock_out is null and user_id = auth.uid();
  delete from employee_sessions where employee_id = p_employee_id
    and employee_id in (select id from employees where user_id = auth.uid());
$$;
