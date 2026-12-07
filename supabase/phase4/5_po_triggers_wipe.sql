-- 5/7 قفل المشتريات المستلمة يتجاوزه حذف الحساب فقط (علامة app.wipe)
create or replace function public._po_locked() returns trigger language plpgsql as $$
declare v uuid := case when tg_op = 'DELETE' then old.po_id else new.po_id end;
begin
  if coalesce(current_setting('app.wipe', true), '') <> '1'
     and (select status from purchase_orders where id = v) <> 'draft' then raise exception 'po_locked'; end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;

create or replace function public._po_no_delete() returns trigger language plpgsql as $$
begin
  if old.status = 'received' and coalesce(current_setting('app.wipe', true), '') <> '1' then
    raise exception 'po_locked'; end if;
  return old;
end $$;
