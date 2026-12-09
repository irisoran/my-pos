-- 3/15 حذف مصروف (للمديرين) + جداول المرتجعات
create or replace function public.delete_expense(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare e employees;
begin
  e := pos_emp();
  if e.id is null or e.role = 'cashier' then raise exception 'forbidden'; end if;
  delete from expenses where id = p_id and user_id = auth.uid() and (e.role = 'general_manager' or branch_id = e.branch_id);
end $$;

create table public.sale_returns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  sale_id uuid not null references public.sales(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete cascade,
  employee_id uuid references public.employees(id) on delete set null,
  by_manager boolean not null default false,
  total_refund numeric(12,2) not null default 0,
  cash_out numeric(12,2) not null default 0,
  note text,
  created_at timestamptz not null default now()
);
create index on public.sale_returns (user_id, branch_id, created_at desc);
create index on public.sale_returns (sale_id);
