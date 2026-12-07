-- 22/27 دفعات العملاء (تسديد الديون / الكريدي)
create table public.customer_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete cascade,
  employee_id uuid references public.employees(id) on delete set null,
  amount numeric(12,2) not null check (amount > 0),
  method text not null default 'cash' check (method in ('cash', 'card')),
  balance_after numeric(12,2) not null,
  note text,
  created_at timestamptz not null default now()
);
create index on public.customer_payments (user_id, customer_id, created_at desc);
create index on public.customer_payments (branch_id, created_at);
alter table public.customer_payments enable row level security;
create policy tenant_select on public.customer_payments for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.customer_payments from anon, authenticated;
grant select on public.customer_payments to authenticated;
