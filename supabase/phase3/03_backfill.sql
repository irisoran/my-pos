-- 3/27 ربط البيانات الحالية بأول مستخدم في auth.users (حسابك الحالي) ثم جعل user_id إلزاميًا
do $$ declare u uuid := (select id from auth.users order by created_at limit 1); t text; begin
  if u is null then raise exception 'لا يوجد مستخدم في auth.users'; end if;
  foreach t in array array['settings','branches','employees','attendance_logs','categories',
    'products','recipes','inventory','inventory_logs','customers','sales','sale_items'] loop
    execute format('update public.%I set user_id = $1 where user_id is null', t) using u;
    execute format('alter table public.%I alter column user_id set not null', t);
  end loop;
end $$;

alter table public.settings add primary key (user_id);
