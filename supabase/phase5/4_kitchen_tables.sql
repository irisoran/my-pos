-- 4/6 جداول طلبات المطبخ
create table public.kitchen_orders (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete cascade,
  ticket_name text not null,
  source text not null default 'pos' check (source in ('pos', 'customer')),
  status text not null default 'new' check (status in ('new', 'preparing', 'ready', 'served', 'cancelled')),
  employee_id uuid references public.employees(id) on delete set null,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.kitchen_order_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  order_id uuid not null references public.kitchen_orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  quantity numeric(12,3) not null check (quantity > 0),
  note text
);
create index on public.kitchen_orders (user_id, branch_id, status, created_at);
create index on public.kitchen_order_items (order_id);
create trigger trg_kitchen_touch before update on public.kitchen_orders
  for each row execute function public.touch_updated_at();
