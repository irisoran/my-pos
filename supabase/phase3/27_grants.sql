-- 27/27 صلاحيات تنفيذ الدوال (الداخلية محجوبة عن المستخدمين) — شغّله أخيرًا
revoke execute on function public._sale_totals(jsonb), public._sale_lines(jsonb, uuid, uuid, uuid),
  public._sale_check(jsonb), public.handle_new_user() from public, anon, authenticated;

revoke execute on function public.open_shift(uuid, numeric), public.close_shift(uuid, numeric, text),
  public.receive_purchase_order(uuid), public.record_customer_payment(uuid, uuid, numeric, text, text)
  from public, anon;

grant execute on function public.open_shift(uuid, numeric), public.close_shift(uuid, numeric, text),
  public.receive_purchase_order(uuid), public.record_customer_payment(uuid, uuid, numeric, text, text)
  to authenticated;
