-- 5/6 أمان المطبخ + البث اللحظي (Realtime)
alter table public.kitchen_orders enable row level security;
alter table public.kitchen_order_items enable row level security;
revoke all on public.kitchen_orders, public.kitchen_order_items from anon, authenticated;
grant select on public.kitchen_orders, public.kitchen_order_items to authenticated;
grant update (status) on public.kitchen_orders to authenticated;

create policy tenant_select on public.kitchen_orders for select to authenticated
  using (user_id = (select auth.uid()));
create policy tenant_select on public.kitchen_order_items for select to authenticated
  using (user_id = (select auth.uid()));
create policy kds_update on public.kitchen_orders for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter publication supabase_realtime add table public.kitchen_orders;
