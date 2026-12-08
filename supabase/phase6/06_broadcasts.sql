-- 6/11 الإشعارات العامة (تظهر أعلى التطبيق للتجار)
create table public.broadcasts (
  id uuid primary key default gen_random_uuid(),
  message text not null,
  kind text not null default 'info' check (kind in ('info', 'warn')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  expires_at timestamptz
);
alter table public.broadcasts enable row level security;
revoke all on public.broadcasts from anon, authenticated;
grant select on public.broadcasts to authenticated;
create policy bc_read on public.broadcasts for select to authenticated
  using (is_active and (expires_at is null or expires_at > now()));
