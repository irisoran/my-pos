-- 5/11 جداول المالك: هوية المالك، أكواد التفعيل، محاولات الإدخال
create table public.app_owner (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table public.activation_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  days int not null check (days in (30, 90, 180, 365)),
  note text,
  created_at timestamptz not null default now(),
  is_used boolean not null default false,
  used_by uuid references auth.users(id) on delete set null,
  used_at timestamptz
);
create table public.activation_attempts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  fails int not null default 0,
  locked_until timestamptz
);
alter table public.app_owner enable row level security;
alter table public.activation_codes enable row level security;
alter table public.activation_attempts enable row level security;
revoke all on public.app_owner, public.activation_codes, public.activation_attempts from anon, authenticated;
