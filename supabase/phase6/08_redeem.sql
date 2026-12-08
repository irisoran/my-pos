-- 8/11 تفعيل كود لمرة واحدة (ذرّي) + قفل ساعة بعد 5 محاولات خاطئة
create or replace function public.redeem_code(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); v text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  a activation_attempts%rowtype; c activation_codes%rowtype; v_exp timestamptz;
begin
  if u is null or not pos_is_gm() then return jsonb_build_object('ok', false, 'reason', 'forbidden'); end if;
  insert into activation_attempts (user_id) values (u) on conflict do nothing;
  select * into a from activation_attempts where user_id = u for update;
  if a.locked_until is not null and a.locked_until > now() then
    return jsonb_build_object('ok', false, 'reason', 'locked', 'minutes', ceil(extract(epoch from a.locked_until - now()) / 60));
  end if;
  update activation_codes set is_used = true, used_by = u, used_at = now() where code = v and not is_used returning * into c;
  if not found then
    update activation_attempts set fails = case when fails >= 4 then 0 else fails + 1 end,
      locked_until = case when fails >= 4 then now() + interval '1 hour' end where user_id = u;
    return jsonb_build_object('ok', false, 'reason', 'invalid', 'left', greatest(4 - a.fails, 0));
  end if;
  update activation_attempts set fails = 0, locked_until = null where user_id = u;
  update settings set plan = 'pro', plan_expires_at = greatest(coalesce(plan_expires_at, now()), now()) + make_interval(days => c.days)
   where user_id = u returning plan_expires_at into v_exp;
  return jsonb_build_object('ok', true, 'expires', v_exp, 'days', c.days);
end $$;
