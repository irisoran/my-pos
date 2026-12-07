-- 9/27 إنشاء موظف وتغيير PIN داخل المتجر
create or replace function public.create_employee(p_branch uuid, p_name text, p_role employee_role, p_pin text, p_phone text default null)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare v_uid uuid := coalesce(auth.uid(), (select user_id from branches where id = p_branch)); v_id uuid;
begin
  if p_pin !~ '^[0-9]{4,6}$' then raise exception 'invalid_pin_format'; end if;
  if v_uid is null or (p_role <> 'general_manager' and not exists (select 1 from branches where id = p_branch and user_id = v_uid)) then
    raise exception 'forbidden_branch'; end if;
  if exists (select 1 from employees where user_id = v_uid and is_active and crypt(p_pin, pin_hash) = pin_hash) then
    raise exception 'pin_already_used'; end if;
  insert into employees (user_id, branch_id, full_name, role, pin_hash, phone)
  values (v_uid, case when p_role = 'general_manager' then null else p_branch end, p_name, p_role, crypt(p_pin, gen_salt('bf')), p_phone)
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.set_employee_pin(p_employee uuid, p_pin text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if p_pin !~ '^[0-9]{4,6}$' then raise exception 'invalid_pin_format'; end if;
  if exists (select 1 from employees where user_id = auth.uid() and is_active and id <> p_employee and crypt(p_pin, pin_hash) = pin_hash) then
    raise exception 'pin_already_used'; end if;
  update employees set pin_hash = crypt(p_pin, gen_salt('bf')), must_change_pin = false
   where id = p_employee and user_id = auth.uid();
  if not found then raise exception 'forbidden'; end if;
end $$;
