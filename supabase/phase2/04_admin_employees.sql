-- 4/11 إنشاء موظف وتغيير PIN (المدير العام فقط)
create or replace function public.admin_create_employee(
  p_branch uuid, p_name text, p_role employee_role, p_pin text, p_phone text default null)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
begin
  if not pos_is_gm() then raise exception 'forbidden'; end if;
  return create_employee(p_branch, p_name, p_role, p_pin, p_phone);
end $$;

create or replace function public.admin_set_pin(p_employee uuid, p_pin text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not pos_is_gm() then raise exception 'forbidden'; end if;
  perform set_employee_pin(p_employee, p_pin);
end $$;
