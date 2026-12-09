-- 15/15 الصلاحيات النهائية (شغّله أخيرًا)
revoke execute on function public._refund_pin_gate(text), public._return_settle(uuid, uuid, numeric),
  public._return_line(uuid, uuid, numeric, uuid, jsonb, uuid), public._shift_totals(uuid, timestamptz),
  public._shift_returns(uuid, timestamptz) from public, anon, authenticated;

revoke execute on function public.add_expense(uuid, numeric, text, text, boolean), public.delete_expense(uuid),
  public.set_refund_pin(text), public.refund_pin_status(), public.return_items(uuid, jsonb, text, text),
  public.shift_preview(uuid) from public, anon;
grant execute on function public.add_expense(uuid, numeric, text, text, boolean), public.delete_expense(uuid),
  public.set_refund_pin(text), public.refund_pin_status(), public.return_items(uuid, jsonb, text, text),
  public.shift_preview(uuid) to authenticated;

-- الدالة القديمة لا تسجّل المرتجعات بشكل صحيح، فنعطّلها
revoke execute on function public.refund_sale(uuid) from authenticated;
