-- 6/27 سياسات الكتابة (ضمن المتجر + الدور) وتقييد أعمدة العملاء والإعدادات
do $$ declare t text; begin
  foreach t in array array['products','categories','recipes'] loop
    execute format('create policy mgr_write on public.%I for all to authenticated
      using (user_id = (select auth.uid()) and public.pos_is_manager())
      with check (user_id = (select auth.uid()) and public.pos_is_manager())', t);
  end loop;
  foreach t in array array['branches','settings','employees'] loop
    execute format('create policy gm_write on public.%I for all to authenticated
      using (user_id = (select auth.uid()) and public.pos_is_gm())
      with check (user_id = (select auth.uid()) and public.pos_is_gm())', t);
  end loop;
end $$;

create policy cust_ins on public.customers for insert to authenticated with check (user_id = (select auth.uid()));
create policy cust_upd on public.customers for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke insert, update on public.customers from authenticated;
grant insert (name, phone, note), update (name, phone, note) on public.customers to authenticated;
revoke update on public.settings from authenticated;
grant update (store_name, currency, tax_rate, prices_include_tax, points_per_currency, point_value, receipt_footer)
  on public.settings to authenticated;
