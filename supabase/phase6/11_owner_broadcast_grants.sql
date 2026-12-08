-- 11/11 إشعار عام + الصلاحيات + تعيين المالك (سجّل حساب irisoran744@gmail.com في التطبيق قبل هذا الجزء)
create or replace function public.owner_broadcast(p_message text, p_kind text default 'info', p_hours int default 72)
returns uuid language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if not is_owner() then raise exception 'forbidden'; end if;
  insert into broadcasts (message, kind, expires_at)
  values (trim(p_message), case when p_kind = 'warn' then 'warn' else 'info' end, now() + make_interval(hours => greatest(p_hours, 1)))
  returning id into v;
  return v;
end $$;

create or replace function public.owner_stop_broadcast(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_owner() then raise exception 'forbidden'; end if;
  update broadcasts set is_active = false where id = p_id;
end $$;

revoke execute on function public.is_owner(), public.owner_generate_codes(int, int, text), public.redeem_code(text),
  public.owner_stats(), public.owner_list_codes(int), public.owner_list_stores(int),
  public.owner_broadcast(text, text, int), public.owner_stop_broadcast(uuid) from public, anon;
grant execute on function public.is_owner(), public.owner_generate_codes(int, int, text), public.redeem_code(text),
  public.owner_stats(), public.owner_list_codes(int), public.owner_list_stores(int),
  public.owner_broadcast(text, text, int), public.owner_stop_broadcast(uuid) to authenticated;

insert into public.app_owner (user_id) select id from auth.users where email = 'irisoran744@gmail.com' on conflict do nothing;
