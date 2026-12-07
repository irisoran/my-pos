-- 25/27 استلام فاتورة شراء: يزيد المخزون ويحدّث التكلفة بمتوسط مرجّح
create or replace function public.receive_purchase_order(p_po uuid) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare e employees; po purchase_orders%rowtype; it record; v_stock numeric;
begin
  e := pos_emp();
  if e.id is null or e.role = 'cashier' then raise exception 'forbidden'; end if;
  select * into po from purchase_orders where id = p_po and user_id = auth.uid() and status = 'draft' for update;
  if not found then raise exception 'po_not_receivable'; end if;
  if e.role = 'branch_manager' and e.branch_id is distinct from po.branch_id then raise exception 'forbidden_branch'; end if;
  for it in select product_id, quantity, unit_cost from purchase_order_items where po_id = p_po loop
    select greatest(coalesce(sum(quantity), 0), 0) into v_stock from inventory
     where product_id = it.product_id and user_id = auth.uid();
    update products set cost = round((v_stock * cost + it.quantity * it.unit_cost) / (v_stock + it.quantity), 2)
     where id = it.product_id and user_id = auth.uid();
    perform _apply_stock(it.product_id, po.branch_id, it.quantity, 'receive', e.id, null, null,
      'فاتورة شراء ' || coalesce(po.invoice_ref, left(po.id::text, 8)));
  end loop;
  update purchase_orders set status = 'received', received_at = now(),
    total = (select coalesce(sum(line_total), 0) from purchase_order_items where po_id = p_po) where id = p_po;
end $$;
