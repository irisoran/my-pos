-- 20/27 أمان الموردين والمشتريات: قراءة للمتجر، كتابة للمديرين
do $$ declare t text; begin
  foreach t in array array['suppliers','purchase_orders','purchase_order_items'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy tenant_select on public.%I for select to authenticated
      using (user_id = (select auth.uid()))', t);
    execute format('create policy mgr_write on public.%I for all to authenticated
      using (user_id = (select auth.uid()) and public.pos_is_manager())
      with check (user_id = (select auth.uid()) and public.pos_is_manager())', t);
  end loop;
end $$;
