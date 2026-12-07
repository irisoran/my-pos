-- 4/27 فرادة الباركود/اسم الفئة/هاتف العميل داخل كل متجر فقط
alter table public.products   drop constraint if exists products_barcode_key;
alter table public.categories drop constraint if exists categories_name_key;
alter table public.customers  drop constraint if exists customers_phone_key;

create unique index products_barcode_tenant on public.products (user_id, barcode) where barcode is not null;
create unique index categories_name_tenant  on public.categories (user_id, name);
create unique index customers_phone_tenant  on public.customers (user_id, phone) where phone is not null;
