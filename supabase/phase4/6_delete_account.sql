-- 6/7 حذف حساب المتجر نهائيًا (المدير العام فقط): الوصفات والمشتريات أولًا ثم الحساب
create or replace function public.delete_store_account(p_confirm text) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid();
begin
  if u is null or not pos_is_gm() then raise exception 'forbidden'; end if;
  if p_confirm <> 'DELETE' then raise exception 'confirmation_required'; end if;
  perform set_config('app.wipe', '1', true);
  delete from customer_payments where user_id = u;
  delete from cash_shifts where user_id = u;
  delete from purchase_order_items where user_id = u;
  delete from purchase_orders where user_id = u;
  delete from suppliers where user_id = u;
  delete from recipes where user_id = u;
  delete from sale_items where user_id = u;
  delete from sales where user_id = u;
  delete from inventory_logs where user_id = u;
  delete from inventory where user_id = u;
  delete from auth.users where id = u;
end $$;
revoke execute on function public.delete_store_account(text) from public, anon;
grant execute on function public.delete_store_account(text) to authenticated;
