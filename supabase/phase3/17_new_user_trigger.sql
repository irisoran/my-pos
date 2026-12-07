-- 17/27 عند تسجيل حساب جديد: إعدادات + فرع رئيسي + مدير عام (PIN 1234 يجب تغييره)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  insert into settings (user_id, store_name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data->>'store_name', ''), 'متجري'));
  insert into branches (user_id, name) values (new.id, 'الفرع الرئيسي');
  insert into employees (user_id, branch_id, full_name, role, pin_hash, must_change_pin)
  values (new.id, null, 'المدير العام', 'general_manager', crypt('1234', gen_salt('bf')), true);
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
