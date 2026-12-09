-- 5/15 إنشاء/تغيير رمز PIN الاسترداد (مدير عام أو مشرف فقط) + حالته
create or replace function public.set_refund_pin(p_pin text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare e employees;
begin
  e := pos_emp();
  if e.id is null or e.role = 'cashier' then raise exception 'forbidden'; end if;
  if p_pin !~ '^[0-9]{4,6}$' then raise exception 'invalid_pin_format'; end if;
  if exists (select 1 from employees where user_id = auth.uid() and is_active and crypt(p_pin, pin_hash) = pin_hash) then
    raise exception 'pin_conflicts_login'; end if;
  insert into refund_pins (user_id, pin_hash, updated_by) values (auth.uid(), crypt(p_pin, gen_salt('bf')), e.id)
  on conflict (user_id) do update set pin_hash = excluded.pin_hash, updated_by = e.id, updated_at = now();
  update refund_attempts set fails = 0, locked_until = null where user_id = auth.uid();
end $$;

create or replace function public.refund_pin_status() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('set', true, 'updated_at', p.updated_at, 'by', e.full_name)
    from refund_pins p left join employees e on e.id = p.updated_by where p.user_id = auth.uid()), '{"set": false}'::jsonb)
$$;
