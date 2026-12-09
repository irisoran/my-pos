-- 8/15 تسوية المرتجع: الدين، نقاط الولاء، حالة الفاتورة، والنقد الخارج من الصندوق
create or replace function public._return_settle(p_sale uuid, p_ret uuid, p_amt numeric) returns numeric
language plpgsql security definer set search_path = public as $$
declare s sales%rowtype; v_old numeric; v_debt numeric := 0; v_cash numeric := 0;
begin
  select * into s from sales where id = p_sale and user_id = auth.uid();
  if s.payment_method = 'cash' then v_cash := p_amt;
  elsif s.payment_method = 'credit' then
    select balance into v_old from customers where id = s.customer_id and user_id = auth.uid() for update;
    v_debt := least(p_amt, greatest(coalesce(v_old, 0), 0));
    v_cash := p_amt - v_debt;
  end if;
  update customers set balance = balance - v_debt,
    loyalty_points = greatest(loyalty_points - coalesce(floor(s.points_earned * p_amt / nullif(s.total, 0)), 0)::int, 0)
   where id = s.customer_id and user_id = auth.uid();
  update sales set refunded_amount = refunded_amount + p_amt,
    status = case when exists (select 1 from sale_items where sale_id = p_sale and returned_qty < quantity) then status else 'refunded' end
   where id = p_sale;
  update sale_returns set total_refund = p_amt, cash_out = v_cash where id = p_ret;
  return v_cash;
end $$;
