-- 10/15 مجاميع الصندوق (مبيعات، دين، مرتجعات نقدية، مصاريف) وسجل المرتجعات
create or replace function public._shift_totals(p_branch uuid, p_from timestamptz) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'cash', coalesce(sum(total) filter (where payment_method = 'cash'), 0),
    'card', coalesce(sum(total) filter (where payment_method not in ('cash', 'credit')), 0),
    'credit', coalesce(sum(total) filter (where payment_method = 'credit'), 0),
    'down', coalesce(sum(amount_paid) filter (where payment_method = 'credit'), 0),
    'debts', (select coalesce(sum(amount), 0) from customer_payments where user_id = auth.uid() and branch_id = p_branch and method = 'cash' and created_at >= p_from),
    'refunds', (select coalesce(sum(cash_out), 0) from sale_returns where user_id = auth.uid() and branch_id = p_branch and created_at >= p_from),
    'expenses', (select coalesce(sum(amount), 0) from expenses where user_id = auth.uid() and branch_id = p_branch and from_drawer and created_at >= p_from))
  from sales where user_id = auth.uid() and branch_id = p_branch and status in ('completed', 'refunded') and created_at >= p_from
$$;

create or replace function public._shift_returns(p_branch uuid, p_from timestamptz) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('by', e.full_name, 'amount', r.total_refund, 'cash_out', r.cash_out,
    'invoice', s.invoice_no, 'at', r.created_at, 'manager', r.by_manager) order by r.created_at), '[]'::jsonb)
  from sale_returns r join sales s on s.id = r.sale_id left join employees e on e.id = r.employee_id
  where r.user_id = auth.uid() and r.branch_id = p_branch and r.created_at >= p_from
$$;
