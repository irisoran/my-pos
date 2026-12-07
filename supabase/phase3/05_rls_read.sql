-- 5/27 حذف كل السياسات القديمة ثم عزل القراءة: كل تاجر يرى بياناته فقط
do $$ declare r record; t text; begin
  for r in select tablename, policyname from pg_policies where schemaname = 'public' loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
  foreach t in array array['settings','branches','employees','attendance_logs','categories',
    'products','recipes','inventory','inventory_logs','customers','sales','sale_items'] loop
    execute format('create policy tenant_select on public.%I for select to authenticated
      using (user_id = (select auth.uid()))', t);
  end loop;
end $$;
