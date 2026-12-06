-- =====================================================================
--  نظام نقاط البيع (POS) — المرحلة 1 — مخطط Supabase
--  شغّل هذا الملف كاملًا في: Supabase Dashboard > SQL Editor (على مشروع جديد)
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- 1) الأنواع (Enums)
-- ---------------------------------------------------------------------
create type employee_role  as enum ('general_manager', 'branch_manager', 'cashier');
create type stock_log_type as enum ('stocktake', 'damage', 'receive', 'transfer_in', 'transfer_out', 'sale', 'return', 'adjustment');
create type payment_method as enum ('cash', 'card', 'credit');          -- credit = آجل (دين على العميل)
create type sale_status    as enum ('completed', 'refunded', 'voided');

-- ---------------------------------------------------------------------
-- 2) دالة تحديث updated_at
-- ---------------------------------------------------------------------
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ---------------------------------------------------------------------
-- 3) الإعدادات العامة (صف واحد)
-- ---------------------------------------------------------------------
create table public.settings (
  id                 int primary key default 1 check (id = 1),
  store_name         text         not null default 'متجري',
  currency           text         not null default 'دج',
  tax_rate           numeric(5,2) not null default 0 check (tax_rate >= 0),
  prices_include_tax boolean      not null default true,
  points_per_currency numeric(12,2) not null default 100 check (points_per_currency >= 0), -- كل X دج = نقطة (0 = تعطيل)
  point_value        numeric(12,2) not null default 1   check (point_value >= 0),          -- قيمة النقطة عند الاستبدال
  receipt_footer     text         not null default 'شكرًا لزيارتكم',
  updated_at         timestamptz  not null default now()
);
insert into public.settings (id) values (1);
create trigger trg_settings_touch before update on public.settings for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- 4) الفروع والمستودعات
-- ---------------------------------------------------------------------
create table public.branches (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  address      text,
  phone        text,
  is_warehouse boolean not null default false,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create trigger trg_branches_touch before update on public.branches for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- 5) الموظفون (PIN مُشفّر) + سجل الحضور والانصراف
-- ---------------------------------------------------------------------
create table public.employees (
  id         uuid primary key default gen_random_uuid(),
  branch_id  uuid references public.branches(id) on delete set null,  -- null = مدير عام (كل الفروع)
  full_name  text not null,
  phone      text,
  role       employee_role not null default 'cashier',
  pin_hash   text not null,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.employees (branch_id);
create trigger trg_employees_touch before update on public.employees for each row execute function public.touch_updated_at();

create table public.attendance_logs (
  id          uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id) on delete cascade,
  branch_id   uuid not null references public.branches(id)  on delete cascade,
  clock_in    timestamptz not null default now(),
  clock_out   timestamptz,
  check (clock_out is null or clock_out >= clock_in)
);
create unique index attendance_one_open_per_employee on public.attendance_logs (employee_id) where clock_out is null;
create index on public.attendance_logs (branch_id, clock_in desc);

-- ---------------------------------------------------------------------
-- 6) الفئات والمنتجات والوصفات
-- ---------------------------------------------------------------------
create table public.categories (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  color      text not null default '#0F6B4F',
  sort_order int  not null default 0
);

create table public.products (
  id           uuid primary key default gen_random_uuid(),
  category_id  uuid references public.categories(id) on delete set null,
  name         text not null,
  barcode      text unique,
  sku          text,
  price        numeric(12,2) not null default 0 check (price >= 0),
  cost         numeric(12,2) not null default 0 check (cost  >= 0),   -- يُستعمل لحساب صافي الربح
  is_composite boolean not null default false,                         -- منتج مركّب (له وصفة)
  is_sellable  boolean not null default true,                          -- false = مادة خام لا تظهر في الكاشير
  track_stock  boolean not null default true,
  unit         text not null default 'قطعة',
  image_url    text,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index on public.products (category_id);
create index on public.products using gin (to_tsvector('simple', name));
create trigger trg_products_touch before update on public.products for each row execute function public.touch_updated_at();

create table public.recipes (
  id            uuid primary key default gen_random_uuid(),
  product_id    uuid not null references public.products(id) on delete cascade,   -- المنتج المركّب
  ingredient_id uuid not null references public.products(id) on delete restrict,  -- المادة الخام
  quantity      numeric(12,3) not null check (quantity > 0),                       -- الكمية لكل وحدة مباعة
  unique (product_id, ingredient_id),
  check (product_id <> ingredient_id)
);

-- ---------------------------------------------------------------------
-- 7) المخزون وسجل حركاته
-- ---------------------------------------------------------------------
create table public.inventory (
  id                  uuid primary key default gen_random_uuid(),
  product_id          uuid not null references public.products(id) on delete cascade,
  branch_id           uuid not null references public.branches(id) on delete cascade,
  quantity            numeric(12,3) not null default 0,       -- يُسمح بالسالب حتى لا يتوقف البيع
  low_stock_threshold numeric(12,3) not null default 0,
  updated_at          timestamptz not null default now(),
  unique (product_id, branch_id)
);
create index on public.inventory (branch_id);

create table public.inventory_logs (
  id                uuid primary key default gen_random_uuid(),
  product_id        uuid not null references public.products(id) on delete cascade,
  branch_id         uuid not null references public.branches(id) on delete cascade,
  related_branch_id uuid references public.branches(id) on delete set null,   -- للتحويل بين الفروع
  employee_id       uuid references public.employees(id) on delete set null,
  type              stock_log_type not null,
  quantity_change   numeric(12,3) not null,
  quantity_after    numeric(12,3) not null,
  sale_id           uuid,
  note              text,
  created_at        timestamptz not null default now()
);
create index on public.inventory_logs (branch_id, created_at desc);
create index on public.inventory_logs (product_id, created_at desc);

-- ---------------------------------------------------------------------
-- 8) العملاء
-- ---------------------------------------------------------------------
create table public.customers (
  id             uuid primary key default gen_random_uuid(),
  name           text not null,
  phone          text unique,
  loyalty_points int  not null default 0 check (loyalty_points >= 0),
  balance        numeric(12,2) not null default 0,   -- موجب = دين على العميل (آجل)
  note           text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create trigger trg_customers_touch before update on public.customers for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- 9) الفواتير وتفاصيلها
--    id يولَّد في الجهاز (UUID) ليكون الإرسال آمنًا من التكرار (idempotent)
-- ---------------------------------------------------------------------
create table public.sales (
  id              uuid primary key,
  invoice_no      bigint generated always as identity,
  branch_id       uuid not null references public.branches(id),
  employee_id     uuid references public.employees(id) on delete set null,
  customer_id     uuid references public.customers(id) on delete set null,
  status          sale_status not null default 'completed',
  payment_method  payment_method not null default 'cash',
  subtotal        numeric(12,2) not null,
  discount_type   text check (discount_type in ('percent','fixed')),
  discount_value  numeric(12,2) not null default 0,
  discount_amount numeric(12,2) not null default 0,
  points_redeemed int           not null default 0,
  points_discount numeric(12,2) not null default 0,
  tax_rate        numeric(5,2)  not null default 0,
  tax_amount      numeric(12,2) not null default 0,
  total           numeric(12,2) not null,
  amount_paid     numeric(12,2) not null default 0,
  change_due      numeric(12,2) not null default 0,
  points_earned   int           not null default 0,
  note            text,
  created_at      timestamptz   not null default now(),  -- وقت البيع الفعلي على الجهاز
  synced_at       timestamptz   not null default now()   -- وقت وصولها للسيرفر
);
create index on public.sales (branch_id, created_at desc);
create index on public.sales (customer_id);
create index on public.sales (employee_id);

create table public.sale_items (
  id           uuid primary key default gen_random_uuid(),
  sale_id      uuid not null references public.sales(id) on delete cascade,
  product_id   uuid references public.products(id) on delete set null,
  product_name text not null,          -- لقطة من الاسم وقت البيع
  quantity     numeric(12,3) not null check (quantity > 0),
  unit_price   numeric(12,2) not null,
  unit_cost    numeric(12,2) not null default 0,   -- لقطة من التكلفة (للمركّب = مجموع تكلفة المكوّنات)
  line_total   numeric(12,2) not null
);
create index on public.sale_items (sale_id);
create index on public.sale_items (product_id);

-- عرض مساعد: ربح كل فاتورة (إجمالي البيع قبل الضريبة والخصم − التكلفة)
create or replace view public.sale_profit with (security_invoker = true) as
select s.id as sale_id, s.branch_id, s.created_at,
       s.total, s.tax_amount,
       (s.total - s.tax_amount) - coalesce(sum(si.unit_cost * si.quantity), 0) as net_profit
from public.sales s
left join public.sale_items si on si.sale_id = s.id
where s.status = 'completed'
group by s.id;

-- ---------------------------------------------------------------------
-- 10) دوال داخلية وإجرائية (RPC)
-- ---------------------------------------------------------------------

-- 10.1 تطبيق حركة مخزون + تسجيلها (داخلية)
create or replace function public._apply_stock(
  p_product uuid, p_branch uuid, p_change numeric, p_type stock_log_type,
  p_employee uuid, p_sale uuid, p_related uuid, p_note text
) returns numeric
language plpgsql security definer set search_path = public, extensions as $$
declare v_after numeric;
begin
  insert into inventory (product_id, branch_id, quantity)
  values (p_product, p_branch, p_change)
  on conflict (product_id, branch_id)
  do update set quantity = inventory.quantity + excluded.quantity, updated_at = now()
  returning quantity into v_after;

  insert into inventory_logs (product_id, branch_id, related_branch_id, employee_id, type, quantity_change, quantity_after, sale_id, note)
  values (p_product, p_branch, p_related, p_employee, p_type, p_change, v_after, p_sale, p_note);

  return v_after;
end $$;

-- 10.2 تسجيل الدخول برمز PIN (+ تسجيل الحضور تلقائيًا)
create or replace function public.login_with_pin(p_branch_id uuid, p_pin text)
returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare v_emp employees%rowtype;
begin
  select * into v_emp from employees
   where is_active
     and crypt(p_pin, pin_hash) = pin_hash
     and (role = 'general_manager' or branch_id = p_branch_id)
   limit 1;
  if not found then return null; end if;

  insert into attendance_logs (employee_id, branch_id) values (v_emp.id, p_branch_id)
  on conflict (employee_id) where clock_out is null do nothing;

  return jsonb_build_object('id', v_emp.id, 'full_name', v_emp.full_name, 'role', v_emp.role, 'branch_id', p_branch_id);
end $$;

-- 10.3 تسجيل الانصراف
create or replace function public.logout_employee(p_employee_id uuid) returns void
language sql security definer set search_path = public as $$
  update attendance_logs set clock_out = now() where employee_id = p_employee_id and clock_out is null;
$$;

-- 10.4 إنشاء موظف / تغيير PIN (للمدير عبر لوحة Supabase الآن، ولوحة الإدارة لاحقًا)
create or replace function public.create_employee(p_branch uuid, p_name text, p_role employee_role, p_pin text, p_phone text default null)
returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare v_id uuid;
begin
  if p_pin !~ '^[0-9]{4,6}$' then raise exception 'invalid_pin_format'; end if;
  if exists (select 1 from employees where is_active and crypt(p_pin, pin_hash) = pin_hash) then
    raise exception 'pin_already_used';
  end if;
  insert into employees (branch_id, full_name, role, pin_hash, phone)
  values (case when p_role = 'general_manager' then null else p_branch end, p_name, p_role, crypt(p_pin, gen_salt('bf')), p_phone)
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.set_employee_pin(p_employee uuid, p_pin text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if p_pin !~ '^[0-9]{4,6}$' then raise exception 'invalid_pin_format'; end if;
  if exists (select 1 from employees where is_active and id <> p_employee and crypt(p_pin, pin_hash) = pin_hash) then
    raise exception 'pin_already_used';
  end if;
  update employees set pin_hash = crypt(p_pin, gen_salt('bf')) where id = p_employee;
end $$;

-- 10.5 تعديل المخزون: جرد / تلف / استلام بضاعة / تعديل يدوي
create or replace function public.adjust_inventory(
  p_product uuid, p_branch uuid, p_type stock_log_type, p_qty numeric, p_employee uuid default null, p_note text default null
) returns numeric
language plpgsql security definer set search_path = public, extensions as $$
declare v_change numeric; v_cur numeric;
begin
  if p_type = 'stocktake' then
    select coalesce(quantity, 0) into v_cur from inventory where product_id = p_product and branch_id = p_branch;
    v_change := p_qty - coalesce(v_cur, 0);                 -- p_qty = الكمية المعدودة فعليًا
  elsif p_type in ('damage') then v_change := -abs(p_qty);
  elsif p_type in ('receive', 'return') then v_change := abs(p_qty);
  elsif p_type = 'adjustment' then v_change := p_qty;       -- موجب أو سالب
  else raise exception 'unsupported_type_use_transfer_stock'; end if;
  return _apply_stock(p_product, p_branch, v_change, p_type, p_employee, null, null, p_note);
end $$;

-- 10.6 تحويل مخزون بين فرعين
create or replace function public.transfer_stock(
  p_product uuid, p_from uuid, p_to uuid, p_qty numeric, p_employee uuid default null, p_note text default null
) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if p_from = p_to then raise exception 'same_branch'; end if;
  if p_qty <= 0 then raise exception 'invalid_quantity'; end if;
  perform _apply_stock(p_product, p_from, -p_qty, 'transfer_out', p_employee, null, p_to,   p_note);
  perform _apply_stock(p_product, p_to,    p_qty, 'transfer_in',  p_employee, null, p_from, p_note);
end $$;

-- 10.7 إنشاء فاتورة (ذرّية + آمنة من التكرار + تخصم المخزون والمكوّنات + تحدّث الولاء)
--   الصيغة المتوقعة:
--   { id, branch_id, employee_id, customer_id, payment_method, amount_paid,
--     discount_type, discount_value, points_redeemed, note, created_at,
--     items: [ { product_id, quantity, unit_price } ] }
create or replace function public.create_sale(p_sale jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_id      uuid := (p_sale->>'id')::uuid;
  v_branch  uuid := (p_sale->>'branch_id')::uuid;
  v_emp     uuid := nullif(p_sale->>'employee_id', '')::uuid;
  v_cust    uuid := nullif(p_sale->>'customer_id', '')::uuid;
  v_method  payment_method := coalesce(p_sale->>'payment_method', 'cash')::payment_method;
  v_dtype   text    := nullif(p_sale->>'discount_type', '');
  v_dvalue  numeric := coalesce((p_sale->>'discount_value')::numeric, 0);
  v_paid    numeric := coalesce((p_sale->>'amount_paid')::numeric, 0);
  v_pts_req int     := coalesce((p_sale->>'points_redeemed')::int, 0);
  v_created timestamptz := coalesce((p_sale->>'created_at')::timestamptz, now());
  s         settings%rowtype;
  v_item    jsonb;
  v_prod    products%rowtype;
  v_ing     record;
  v_qty numeric; v_price numeric; v_cost numeric;
  v_subtotal numeric := 0; v_disc numeric := 0;
  v_pts_used int := 0; v_pts_disc numeric := 0; v_cust_pts int;
  v_net numeric; v_tax numeric; v_total numeric; v_change numeric := 0;
  v_earned int := 0; v_debt numeric := 0; v_invoice bigint;
begin
  select invoice_no into v_invoice from sales where id = v_id;
  if found then
    return jsonb_build_object('id', v_id, 'invoice_no', v_invoice, 'duplicate', true);
  end if;

  if p_sale->'items' is null or jsonb_array_length(p_sale->'items') = 0 then
    raise exception 'empty_sale';
  end if;
  select * into s from settings where id = 1;

  for v_item in select * from jsonb_array_elements(p_sale->'items') loop
    v_subtotal := v_subtotal + (v_item->>'quantity')::numeric * (v_item->>'unit_price')::numeric;
  end loop;
  v_subtotal := round(v_subtotal, 2);

  if v_dtype = 'percent' then
    v_disc := round(v_subtotal * least(v_dvalue, 100) / 100, 2);
  elsif v_dtype = 'fixed' then
    v_disc := least(v_dvalue, v_subtotal);
  end if;

  if v_cust is not null and v_pts_req > 0 and s.point_value > 0 then
    select loyalty_points into v_cust_pts from customers where id = v_cust for update;
    v_pts_used := least(v_pts_req, coalesce(v_cust_pts, 0));
    v_pts_disc := least(v_pts_used * s.point_value, v_subtotal - v_disc);
    v_pts_used := ceil(v_pts_disc / s.point_value)::int;
  end if;

  v_net := v_subtotal - v_disc - v_pts_disc;
  if s.prices_include_tax then
    v_total := round(v_net, 2);
    v_tax   := round(v_net - v_net / (1 + s.tax_rate / 100), 2);
  else
    v_tax   := round(v_net * s.tax_rate / 100, 2);
    v_total := round(v_net + v_tax, 2);
  end if;

  if v_method = 'credit' and v_cust is null then raise exception 'credit_requires_customer'; end if;
  if v_method = 'card' then v_paid := v_total; end if;
  if v_method = 'credit' then v_debt := greatest(v_total - v_paid, 0);
  else v_change := greatest(v_paid - v_total, 0); end if;

  if v_cust is not null and s.points_per_currency > 0 then
    v_earned := floor(v_total / s.points_per_currency)::int;
  end if;

  insert into sales (id, branch_id, employee_id, customer_id, payment_method, subtotal,
                     discount_type, discount_value, discount_amount, points_redeemed, points_discount,
                     tax_rate, tax_amount, total, amount_paid, change_due, points_earned, note, created_at)
  values (v_id, v_branch, v_emp, v_cust, v_method, v_subtotal,
          v_dtype, v_dvalue, v_disc, v_pts_used, v_pts_disc,
          s.tax_rate, v_tax, v_total, v_paid, v_change, v_earned, p_sale->>'note', v_created)
  returning invoice_no into v_invoice;

  for v_item in select * from jsonb_array_elements(p_sale->'items') loop
    select * into v_prod from products where id = (v_item->>'product_id')::uuid;
    if not found then raise exception 'product_not_found: %', v_item->>'product_id'; end if;
    v_qty   := (v_item->>'quantity')::numeric;
    v_price := (v_item->>'unit_price')::numeric;

    if v_prod.is_composite then
      select coalesce(sum(i.cost * rc.quantity), 0) into v_cost
        from recipes rc join products i on i.id = rc.ingredient_id where rc.product_id = v_prod.id;
    else
      v_cost := v_prod.cost;
    end if;

    insert into sale_items (sale_id, product_id, product_name, quantity, unit_price, unit_cost, line_total)
    values (v_id, v_prod.id, v_prod.name, v_qty, v_price, v_cost, round(v_qty * v_price, 2));

    if v_prod.is_composite then
      for v_ing in select ingredient_id, quantity from recipes where product_id = v_prod.id loop
        perform _apply_stock(v_ing.ingredient_id, v_branch, -(v_ing.quantity * v_qty), 'sale', v_emp, v_id, null, null);
      end loop;
    elsif v_prod.track_stock then
      perform _apply_stock(v_prod.id, v_branch, -v_qty, 'sale', v_emp, v_id, null, null);
    end if;
  end loop;

  if v_cust is not null then
    update customers
       set loyalty_points = loyalty_points - v_pts_used + v_earned,
           balance        = balance + v_debt
     where id = v_cust;
  end if;

  return jsonb_build_object('id', v_id, 'invoice_no', v_invoice, 'total', v_total,
                            'points_earned', v_earned, 'duplicate', false);
end $$;

-- ---------------------------------------------------------------------
-- 11) الصلاحيات و RLS
--   النموذج: كل جهاز يسجّل دخولًا واحدًا بحساب Supabase Auth (حساب المتجر)،
--   ثم يدخل الموظفون برمز PIN عبر الدالة login_with_pin.
--   الكتابة على الفواتير/المخزون/الموظفين تتم حصريًا عبر الدوال أعلاه.
--   (في المرحلة 2 سنضيف صلاحيات الكتابة للوحة الإدارة حسب الدور.)
-- ---------------------------------------------------------------------
alter table public.settings        enable row level security;
alter table public.branches        enable row level security;
alter table public.employees       enable row level security;
alter table public.attendance_logs enable row level security;
alter table public.categories      enable row level security;
alter table public.products        enable row level security;
alter table public.recipes         enable row level security;
alter table public.inventory       enable row level security;
alter table public.inventory_logs  enable row level security;
alter table public.customers       enable row level security;
alter table public.sales           enable row level security;
alter table public.sale_items      enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

grant usage on schema public to authenticated;
grant select on public.settings, public.branches, public.attendance_logs, public.categories, public.products,
                public.recipes, public.inventory, public.inventory_logs, public.customers,
                public.sales, public.sale_items, public.sale_profit to authenticated;
-- الموظفون: كل الأعمدة ما عدا pin_hash
grant select (id, branch_id, full_name, phone, role, is_active, created_at, updated_at) on public.employees to authenticated;
grant insert, update on public.customers to authenticated;

do $$
declare t text;
begin
  foreach t in array array['settings','branches','employees','attendance_logs','categories','products',
                           'recipes','inventory','inventory_logs','customers','sales','sale_items'] loop
    execute format('create policy "auth_select" on public.%I for select to authenticated using (true)', t);
  end loop;
end $$;
create policy "auth_insert_customers" on public.customers for insert to authenticated with check (true);
create policy "auth_update_customers" on public.customers for update to authenticated using (true) with check (true);

-- الدوال التي يستدعيها التطبيق
grant execute on function public.login_with_pin(uuid, text)   to authenticated;
grant execute on function public.logout_employee(uuid)        to authenticated;
grant execute on function public.create_sale(jsonb)           to authenticated;
-- adjust_inventory / transfer_stock / create_employee / set_employee_pin: للمرحلة 2 (لوحة الإدارة)، تعمل الآن من SQL Editor.

-- ---------------------------------------------------------------------
-- 12) بيانات تجريبية (اختيارية — احذفها في الإنتاج وغيّر رموز PIN!)
-- ---------------------------------------------------------------------
do $$
declare b uuid; c1 uuid; c2 uuid; coffee uuid; milk uuid; latte uuid;
begin
  insert into branches (name, address) values ('الفرع الرئيسي', 'وهران') returning id into b;
  perform create_employee(b, 'المدير العام', 'general_manager', '1234');
  perform create_employee(b, 'كاشير 1',      'cashier',         '1111');

  insert into categories (name, color, sort_order) values ('مشروبات', '#0F6B4F', 1) returning id into c1;
  insert into categories (name, color, sort_order) values ('إكسسوارات', '#B45309', 2) returning id into c2;

  insert into products (name, price, cost, is_sellable, unit) values ('بن (مادة خام)',   0, 1.2, false, 'غ') returning id into coffee;
  insert into products (name, price, cost, is_sellable, unit) values ('حليب (مادة خام)', 0, 0.15, false, 'مل') returning id into milk;
  insert into products (category_id, name, price, is_composite) values (c1, 'لاتيه', 250, true) returning id into latte;
  insert into recipes (product_id, ingredient_id, quantity) values (latte, coffee, 18), (latte, milk, 200);
  insert into inventory (product_id, branch_id, quantity, low_stock_threshold) values (coffee, b, 5000, 500), (milk, b, 20000, 2000);

  insert into products (category_id, name, barcode, price, cost) values
    (c1, 'ماء معدني 1.5ل', '6130000000011', 40,  25),
    (c2, 'شاحن سريع USB-C', '6130000000028', 1200, 800),
    (c2, 'سماعات أذن',      '6130000000035', 900,  550);
  insert into inventory (product_id, branch_id, quantity, low_stock_threshold)
    select id, b, 50, 5 from products where is_sellable and not is_composite;
end $$;
