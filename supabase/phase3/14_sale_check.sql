-- 14/27 التحقق أن الفرع والعميل والموظف يخصّون المتجر نفسه
create or replace function public._sale_check(p_sale jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare v_cust uuid := nullif(p_sale->>'customer_id', '')::uuid; v_emp uuid := nullif(p_sale->>'employee_id', '')::uuid;
begin
  if not exists (select 1 from branches where id = (p_sale->>'branch_id')::uuid and user_id = auth.uid()) then
    raise exception 'forbidden_branch'; end if;
  if v_cust is not null and not exists (select 1 from customers where id = v_cust and user_id = auth.uid()) then
    raise exception 'customer_not_found'; end if;
  if v_emp is not null and not exists (select 1 from employees where id = v_emp and user_id = auth.uid()) then
    raise exception 'employee_not_found'; end if;
  if jsonb_array_length(coalesce(p_sale->'items', '[]'::jsonb)) = 0 then raise exception 'empty_sale'; end if;
end $$;
