-- 1/15 أعمدة جديدة + جدول المصاريف اليومية
alter table public.products add column if not exists supplier_id uuid references public.suppliers(id) on delete set null;
alter table public.sale_items add column if not exists returned_qty numeric(12,3) not null default 0;
alter table public.sales add column if not exists refunded_amount numeric(12,2) not null default 0;
alter table public.cash_shifts add column if not exists expenses_total numeric(12,2) not null default 0;
alter table public.cash_shifts add column if not exists refunds_total numeric(12,2) not null default 0;
alter table public.cash_shifts add column if not exists returns_log jsonb not null default '[]'::jsonb;

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete cascade,
  employee_id uuid references public.employees(id) on delete set null,
  category text not null default 'أخرى',
  amount numeric(12,2) not null check (amount > 0),
  note text,
  from_drawer boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.expenses (user_id, branch_id, created_at desc);
