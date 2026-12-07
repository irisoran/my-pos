-- 1/27 عمود user_id (مالك المتجر) لكل الجداول الحالية
do $$ declare t text; begin
  foreach t in array array['settings','branches','employees','attendance_logs','categories',
    'products','recipes','inventory','inventory_logs','customers','sales','sale_items'] loop
    execute format('alter table public.%I add column if not exists user_id uuid
      references auth.users(id) on delete cascade default auth.uid()', t);
    execute format('create index if not exists %I on public.%I (user_id)', t || '_user_idx', t);
  end loop;
end $$;

alter table public.employees add column if not exists must_change_pin boolean not null default false;
grant select (user_id, must_change_pin) on public.employees to authenticated;
