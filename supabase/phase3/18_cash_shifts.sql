-- 18/27 جدول إغلاق الصندوق (Z-Report)
create table public.cash_shifts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete cascade,
  opened_by uuid references public.employees(id) on delete set null,
  closed_by uuid references public.employees(id) on delete set null,
  status text not null default 'open' check (status in ('open', 'closed')),
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  opening_cash numeric(12,2) not null default 0 check (opening_cash >= 0),
  cash_sales numeric(12,2) not null default 0,
  card_sales numeric(12,2) not null default 0,
  credit_sales numeric(12,2) not null default 0,
  expected_cash numeric(12,2),
  counted_cash numeric(12,2),
  difference numeric(12,2) generated always as (counted_cash - expected_cash) stored,  -- سالب = عجز
  note text
);
create unique index cash_shifts_one_open on public.cash_shifts (branch_id) where status = 'open';
create index on public.cash_shifts (user_id, branch_id, opened_at desc);
alter table public.cash_shifts enable row level security;
create policy tenant_select on public.cash_shifts for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.cash_shifts from anon, authenticated;
grant select on public.cash_shifts to authenticated;
