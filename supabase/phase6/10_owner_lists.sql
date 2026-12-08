-- 10/11 قوائم المالك: الأكواد والمتاجر
create or replace function public.owner_list_codes(p_limit int default 100)
returns table(code text, days int, is_used boolean, created_at timestamptz, used_at timestamptz, store text, note text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_owner() then raise exception 'forbidden'; end if;
  return query select regexp_replace(c.code, '(.{4})(?=.)', '\1-', 'g'), c.days, c.is_used, c.created_at, c.used_at, s.store_name, c.note
    from activation_codes c left join settings s on s.user_id = c.used_by order by c.created_at desc limit p_limit;
end $$;

create or replace function public.owner_list_stores(p_limit int default 100)
returns table(store text, email text, plan text, expires timestamptz, created timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_owner() then raise exception 'forbidden'; end if;
  return query select s.store_name, u.email::text, s.plan, s.plan_expires_at, u.created_at
    from settings s join auth.users u on u.id = s.user_id order by u.created_at desc limit p_limit;
end $$;
