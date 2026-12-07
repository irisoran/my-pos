-- 2/27 الإعدادات صف لكل متجر + خطة الاشتراك (id يبقى =1 لتعمل الواجهة الحالية)
alter table public.settings drop constraint if exists settings_id_check;
alter table public.settings drop constraint if exists settings_pkey;
alter table public.settings alter column id set default 1;

alter table public.settings
  add column if not exists plan text not null default 'free' check (plan in ('free', 'pro')),
  add column if not exists plan_expires_at timestamptz;
