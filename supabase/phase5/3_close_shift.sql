-- 3/6 إغلاق الصندوق يشترط إدخال المبلغ المعدود
create or replace function public.close_shift(p_shift uuid, p_counted numeric, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare e employees; sh cash_shifts%rowtype; v_cash numeric; v_card numeric; v_credit numeric; v_pay numeric; v_exp numeric;
begin
  e := pos_emp();
  if p_counted is null or p_counted < 0 then raise exception 'counted_required'; end if;
  if e.id is null then raise exception 'forbidden'; end if;
  select * into sh from cash_shifts where id = p_shift and user_id = auth.uid() and status = 'open' for update;
  if not found then raise exception 'shift_not_open'; end if;
  if e.role <> 'general_manager' and e.branch_id is distinct from sh.branch_id then raise exception 'forbidden_branch'; end if;
  select coalesce(sum(total) filter (where payment_method = 'cash'), 0),
         coalesce(sum(total) filter (where payment_method not in ('cash', 'credit')), 0),
         coalesce(sum(total) filter (where payment_method = 'credit'), 0),
         coalesce(sum(amount_paid) filter (where payment_method = 'credit'), 0)
    into v_cash, v_card, v_credit, v_pay from sales
   where branch_id = sh.branch_id and status = 'completed' and created_at >= sh.opened_at;
  select v_pay + coalesce(sum(amount), 0) into v_pay from customer_payments
   where branch_id = sh.branch_id and method = 'cash' and created_at >= sh.opened_at;
  v_exp := sh.opening_cash + v_cash + v_pay;
  update cash_shifts set status = 'closed', closed_at = now(), closed_by = e.id, cash_sales = v_cash,
    card_sales = v_card, credit_sales = v_credit, expected_cash = v_exp, counted_cash = p_counted,
    note = coalesce(p_note, note) where id = p_shift;
  return jsonb_build_object('expected', v_exp, 'counted', p_counted, 'difference', p_counted - v_exp);
end $$;
