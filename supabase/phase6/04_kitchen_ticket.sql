-- 4/11 ربط طلب المطبخ بالطاولة (ticket_id) لتحصيل الدفع بعد الجاهزية
alter table public.kitchen_orders add column if not exists ticket_id uuid;
create index if not exists kitchen_orders_ticket_idx on public.kitchen_orders (user_id, ticket_id);

create or replace function public.send_to_kitchen(p_order jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare e employees; v_id uuid := (p_order->>'id')::uuid; v_branch uuid := (p_order->>'branch_id')::uuid;
begin
  e := pos_emp();
  if e.id is null then raise exception 'forbidden'; end if;
  if not exists (select 1 from branches where id = v_branch and user_id = auth.uid()) then
    raise exception 'forbidden_branch'; end if;
  if exists (select 1 from kitchen_orders where id = v_id) then return v_id; end if;
  insert into kitchen_orders (id, branch_id, ticket_name, ticket_id, source, employee_id, note)
  values (v_id, v_branch, coalesce(nullif(trim(p_order->>'ticket_name'), ''), 'طلب'), nullif(p_order->>'ticket_id', '')::uuid,
    case when p_order->>'source' = 'customer' then 'customer' else 'pos' end, e.id, nullif(p_order->>'note', ''));
  insert into kitchen_order_items (order_id, product_id, product_name, quantity, note)
  select v_id, p.id, p.name, (i->>'quantity')::numeric, nullif(i->>'note', '')
  from jsonb_array_elements(p_order->'items') i
  join products p on p.id = (i->>'product_id')::uuid and p.user_id = auth.uid();
  if not exists (select 1 from kitchen_order_items where order_id = v_id) then raise exception 'empty_order'; end if;
  return v_id;
end $$;
