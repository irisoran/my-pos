-- 9/15 استرداد صنف أو أكثر أو فاتورة كاملة: الكاشير يحتاج PIN الاسترداد، والمدير بدونه
create or replace function public.return_items(p_sale uuid, p_items jsonb, p_pin text default null, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare e employees; s sales%rowtype; it jsonb; v_amt numeric := 0; v_cash numeric; v_id uuid := gen_random_uuid(); v_gate text;
begin
  e := pos_emp();
  if e.id is null then raise exception 'forbidden'; end if;
  select * into s from sales where id = p_sale and user_id = auth.uid() for update;
  if not found or s.status <> 'completed' then raise exception 'not_refundable'; end if;
  if e.role <> 'general_manager' and e.branch_id is distinct from s.branch_id then raise exception 'forbidden_branch'; end if;
  if e.role = 'cashier' then
    v_gate := _refund_pin_gate(p_pin);
    if v_gate is not null then return jsonb_build_object('ok', false, 'reason', v_gate); end if;
  end if;
  insert into sale_returns (id, sale_id, branch_id, employee_id, by_manager, note)
  values (v_id, p_sale, s.branch_id, e.id, e.role <> 'cashier', p_note);
  for it in select * from jsonb_array_elements(p_items) loop
    v_amt := v_amt + _return_line(p_sale, v_id, s.total / nullif(s.subtotal, 0), s.branch_id, it, e.id);
  end loop;
  v_amt := least(v_amt, s.total - s.refunded_amount);
  if v_amt <= 0 then raise exception 'invalid_quantity'; end if;
  v_cash := _return_settle(p_sale, v_id, v_amt);
  return jsonb_build_object('ok', true, 'refund', v_amt, 'cash_out', v_cash, 'by_manager', e.role <> 'cashier');
end $$;
