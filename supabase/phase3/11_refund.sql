-- 11/27 استرجاع فاتورة (داخل المتجر فقط)
create or replace function public.refund_sale(p_sale uuid) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare e employees; s sales%rowtype; l record;
begin
  e := pos_emp();
  if e.id is null or e.role = 'cashier' then raise exception 'forbidden'; end if;
  select * into s from sales where id = p_sale and user_id = auth.uid() for update;
  if not found or s.status <> 'completed' then raise exception 'not_refundable'; end if;
  if e.role = 'branch_manager' and e.branch_id is distinct from s.branch_id then raise exception 'forbidden_branch'; end if;
  for l in select product_id, -quantity_change as q from inventory_logs where sale_id = p_sale and type = 'sale' loop
    perform _apply_stock(l.product_id, s.branch_id, l.q, 'return', e.id, p_sale, null, 'استرجاع');
  end loop;
  update sales set status = 'refunded' where id = p_sale;
  update customers set
    loyalty_points = greatest(loyalty_points - s.points_earned + s.points_redeemed, 0),
    balance = balance - case when s.payment_method = 'credit' then greatest(s.total - s.amount_paid, 0) else 0 end
  where id = s.customer_id and user_id = auth.uid();
end $$;
