-- 7/11 هوية المالك + توليد أكواد تفعيل عشوائية مشفّرة (gen_random_bytes)
create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from app_owner where user_id = auth.uid())
$$;

create or replace function public.owner_generate_codes(p_days int, p_count int default 1, p_note text default null)
returns table(code text, days int) language plpgsql security definer set search_path = public, extensions as $$
declare i int; v text;
begin
  if not is_owner() then raise exception 'forbidden'; end if;
  if p_days not in (30, 90, 180, 365) or p_count not between 1 and 50 then raise exception 'invalid_args'; end if;
  for i in 1..p_count loop
    v := upper(encode(gen_random_bytes(8), 'hex'));
    insert into activation_codes (code, days, note) values (v, p_days, p_note);
    code := regexp_replace(v, '(.{4})(?=.)', '\1-', 'g'); days := p_days;
    return next;
  end loop;
end $$;
