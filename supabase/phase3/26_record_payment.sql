-- 26/27 تسجيل دفعة من عميل (تسديد دين) — لا تتجاوز الدين الحالي
create or replace function public.record_customer_payment(
  p_customer uuid, p_branch uuid, p_amount numeric, p_method text default 'cash', p_note text default null)
returns numeric language plpgsql security definer set search_path = public as $$
declare e employees; v_bal numeric;
begin
  e := pos_emp();
  if e.id is null then raise exception 'forbidden'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'invalid_amount'; end if;
  if not exists (select 1 from branches where id = p_branch and user_id = auth.uid())
     or (e.role <> 'general_manager' and e.branch_id is distinct from p_branch) then
    raise exception 'forbidden_branch'; end if;
  update customers set balance = balance - p_amount
   where id = p_customer and user_id = auth.uid() and balance >= p_amount returning balance into v_bal;
  if not found then raise exception 'exceeds_balance_or_not_found'; end if;
  insert into customer_payments (customer_id, branch_id, employee_id, amount, method, note, balance_after)
  values (p_customer, p_branch, e.id, p_amount, p_method, p_note, v_bal);
  return v_bal;
end $$;
