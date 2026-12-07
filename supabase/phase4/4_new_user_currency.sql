-- 4/7 المتجر الجديد: الاسم والعملة من نموذج التسجيل (الافتراضي دج)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  insert into settings (user_id, store_name, currency)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data->>'store_name'), ''), 'متجري'),
          coalesce(nullif(trim(new.raw_user_meta_data->>'currency'), ''), 'دج'));
  insert into branches (user_id, name) values (new.id, 'الفرع الرئيسي');
  insert into employees (user_id, branch_id, full_name, role, pin_hash, must_change_pin)
  values (new.id, null, 'المدير العام', 'general_manager', crypt('1234', gen_salt('bf')), true);
  return new;
end $$;
