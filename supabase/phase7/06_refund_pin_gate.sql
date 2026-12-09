-- 6/15 بوابة PIN الاسترداد للكاشير: قفل 15 دقيقة بعد 5 محاولات خاطئة
create or replace function public._refund_pin_gate(p_pin text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare u uuid := auth.uid(); a refund_attempts%rowtype; h text;
begin
  if p_pin is null or p_pin = '' then return 'pin_required'; end if;
  select pin_hash into h from refund_pins where user_id = u;
  if h is null then return 'no_pin_set'; end if;
  insert into refund_attempts (user_id) values (u) on conflict do nothing;
  select * into a from refund_attempts where user_id = u for update;
  if a.locked_until > now() then return 'locked'; end if;
  if crypt(p_pin, h) = h then
    update refund_attempts set fails = 0, locked_until = null where user_id = u;
    return null;
  end if;
  update refund_attempts set fails = case when fails >= 4 then 0 else fails + 1 end,
    locked_until = case when fails >= 4 then now() + interval '15 minutes' end where user_id = u;
  return 'pin_invalid';
end $$;
