-- 21/27 قفل فواتير الشراء المستلمة ضد التعديل والحذف
create or replace function public._po_locked() returns trigger language plpgsql as $$
declare v uuid := case when tg_op = 'DELETE' then old.po_id else new.po_id end;
begin
  if (select status from purchase_orders where id = v) <> 'draft' then raise exception 'po_locked'; end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
create trigger po_items_locked before insert or update or delete on public.purchase_order_items
  for each row execute function public._po_locked();

create or replace function public._po_no_delete() returns trigger language plpgsql as $$
begin
  if old.status = 'received' then raise exception 'po_locked'; end if;
  return old;
end $$;
create trigger po_no_delete before delete on public.purchase_orders
  for each row execute function public._po_no_delete();
