-- 2/7 إنشاء فاتورة: كل طرق الدفع غير النقدية تُحسب مدفوعة بالكامل
create or replace function public.create_sale(p_sale jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_id uuid := (p_sale->>'id')::uuid; v_branch uuid := (p_sale->>'branch_id')::uuid;
  v_emp uuid := nullif(p_sale->>'employee_id', '')::uuid; v_cust uuid := nullif(p_sale->>'customer_id', '')::uuid;
  v_method payment_method := coalesce(p_sale->>'payment_method', 'cash')::payment_method;
  v_paid numeric := coalesce((p_sale->>'amount_paid')::numeric, 0); t jsonb; v_inv bigint; v_debt numeric := 0; v_change numeric := 0;
begin
  select invoice_no into v_inv from sales where id = v_id and user_id = auth.uid();
  if found then return jsonb_build_object('id', v_id, 'invoice_no', v_inv, 'duplicate', true); end if;
  perform _sale_check(p_sale);
  t := _sale_totals(p_sale);
  if v_method = 'credit' and v_cust is null then raise exception 'credit_requires_customer'; end if;
  if v_method not in ('cash', 'credit') then v_paid := (t->>'total')::numeric; end if;
  if v_method = 'credit' then v_debt := greatest((t->>'total')::numeric - v_paid, 0);
  else v_change := greatest(v_paid - (t->>'total')::numeric, 0); end if;
  insert into sales (id, branch_id, employee_id, customer_id, payment_method, subtotal, discount_type, discount_value,
    discount_amount, points_redeemed, points_discount, tax_rate, tax_amount, total, amount_paid, change_due,
    points_earned, note, created_at)
  values (v_id, v_branch, v_emp, v_cust, v_method, (t->>'subtotal')::numeric, nullif(p_sale->>'discount_type', ''),
    coalesce((p_sale->>'discount_value')::numeric, 0), (t->>'discount')::numeric, (t->>'pts_used')::int,
    (t->>'pts_disc')::numeric, (t->>'rate')::numeric, (t->>'tax')::numeric, (t->>'total')::numeric, v_paid,
    v_change, (t->>'earned')::int, p_sale->>'note', coalesce((p_sale->>'created_at')::timestamptz, now()))
  returning invoice_no into v_inv;
  perform _sale_lines(p_sale, v_id, v_branch, v_emp);
  update customers set loyalty_points = loyalty_points - (t->>'pts_used')::int + (t->>'earned')::int,
    balance = balance + v_debt where id = v_cust;
  return jsonb_build_object('id', v_id, 'invoice_no', v_inv, 'total', (t->>'total')::numeric, 'duplicate', false);
end $$;
