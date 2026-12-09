-- 4/15 أصناف المرتجع + رمز PIN الاسترداد + محاولاته + الأمان
create table public.sale_return_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  return_id uuid not null references public.sale_returns(id) on delete cascade,
  sale_item_id uuid references public.sale_items(id) on delete set null,
  product_id uuid references public.products(id) on delete set null,
  quantity numeric(12,3) not null,
  amount numeric(12,2) not null
);
create table public.refund_pins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  pin_hash text not null,
  updated_by uuid references public.employees(id) on delete set null,
  updated_at timestamptz not null default now()
);
create table public.refund_attempts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  fails int not null default 0,
  locked_until timestamptz
);
alter table public.sale_returns enable row level security;
alter table public.sale_return_items enable row level security;
alter table public.refund_pins enable row level security;
alter table public.refund_attempts enable row level security;
revoke all on public.sale_returns, public.sale_return_items, public.refund_pins, public.refund_attempts from anon, authenticated;
grant select on public.sale_returns, public.sale_return_items to authenticated;
create policy tenant_select on public.sale_returns for select to authenticated using (user_id = (select auth.uid()));
create policy tenant_select on public.sale_return_items for select to authenticated using (user_id = (select auth.uid()));
