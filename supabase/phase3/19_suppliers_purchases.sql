-- 19/27 الموردون وفواتير الشراء
create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null, phone text, address text, note text,
  is_active boolean not null default true, created_at timestamptz not null default now()
);
create table public.purchase_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete cascade,
  supplier_id uuid references public.suppliers(id) on delete set null,
  status text not null default 'draft' check (status in ('draft', 'received', 'cancelled')),
  invoice_ref text, total numeric(12,2) not null default 0, paid numeric(12,2) not null default 0,
  note text, created_by uuid references public.employees(id) on delete set null,
  created_at timestamptz not null default now(), received_at timestamptz
);
create table public.purchase_order_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  po_id uuid not null references public.purchase_orders(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  quantity numeric(12,3) not null check (quantity > 0),
  unit_cost numeric(12,2) not null check (unit_cost >= 0),
  line_total numeric(12,2) generated always as (round(quantity * unit_cost, 2)) stored
);
create index on public.purchase_orders (user_id, branch_id, created_at desc);
create index on public.purchase_order_items (po_id);
