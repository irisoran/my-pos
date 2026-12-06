-- 6/11 التحويل بين الفروع
create or replace function public.admin_transfer(
  p_product uuid, p_from uuid, p_to uuid, p_qty numeric, p_note text default null)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare e employees;
begin
  e := pos_emp();
  if e.id is null or e.role = 'cashier' then raise exception 'forbidden'; end if;
  if e.role = 'branch_manager' and e.branch_id is distinct from p_from then raise exception 'forbidden_branch'; end if;
  perform transfer_stock(p_product, p_from, p_to, p_qty, e.id, p_note);
end $$;
