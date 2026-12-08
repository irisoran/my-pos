-- 9/11 إحصائيات المالك
create or replace function public.owner_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_owner() then raise exception 'forbidden'; end if;
  return jsonb_build_object(
    'stores', (select count(*) from settings),
    'active_pro', (select count(*) from settings where plan = 'pro' and (plan_expires_at is null or plan_expires_at > now())),
    'expired', (select count(*) from settings where plan = 'pro' and plan_expires_at <= now()),
    'free', (select count(*) from settings where plan = 'free'),
    'expiring_7d', (select count(*) from settings where plan = 'pro' and plan_expires_at between now() and now() + interval '7 days'),
    'new_7d', (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'codes_total', (select count(*) from activation_codes),
    'codes_used', (select count(*) from activation_codes where is_used),
    'sales_today', (select count(*) from sales where created_at >= date_trunc('day', now())));
end $$;
