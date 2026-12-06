-- 3/11 صلاحيات الكتابة: المنتجات/الفئات/الوصفات للمديرين، الفروع/الإعدادات/الموظفين للمدير العام
grant insert, update, delete on public.products, public.categories, public.recipes to authenticated;
grant insert, update on public.branches to authenticated;
grant update on public.settings to authenticated;
grant update (branch_id, full_name, phone, role, is_active) on public.employees to authenticated;

do $$ declare t text; begin
  foreach t in array array['products','categories','recipes'] loop
    execute format('create policy mgr_write on public.%I for all to authenticated
      using (public.pos_is_manager()) with check (public.pos_is_manager())', t);
  end loop;
  foreach t in array array['branches','settings','employees'] loop
    execute format('create policy gm_write on public.%I for all to authenticated
      using (public.pos_is_gm()) with check (public.pos_is_gm())', t);
  end loop;
end $$;
