-- 11/11 منح الصلاحيات النهائية للدوال (شغّله أخيرًا)
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.login_with_pin(uuid, text), public.logout_employee(uuid), public.create_sale(jsonb),
  public.pos_emp(), public.pos_is_manager(), public.pos_is_gm(),
  public.admin_create_employee(uuid, text, employee_role, text, text),
  public.admin_set_pin(uuid, text),
  public.admin_inventory(uuid, uuid, stock_log_type, numeric, text, numeric),
  public.admin_transfer(uuid, uuid, uuid, numeric, text),
  public.refund_sale(uuid),
  public.report_sales(timestamptz, timestamptz, uuid, uuid, text),
  public.report_products(timestamptz, timestamptz, uuid),
  public.report_inventory(uuid)
to authenticated;
