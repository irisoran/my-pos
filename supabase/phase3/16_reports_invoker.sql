-- 16/27 التقارير تعمل بصلاحيات المستخدم فتطبّق RLS تلقائيًا (عزل المتجر)
alter function public.report_sales(timestamptz, timestamptz, uuid, uuid, text) security invoker;
alter function public.report_products(timestamptz, timestamptz, uuid) security invoker;
alter function public.report_inventory(uuid) security invoker;
