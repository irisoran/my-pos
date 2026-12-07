-- 7/7 حدود الباقة المجانية في قاعدة البيانات: 50 منتجًا وفرع واحد
create or replace function public._plan_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_lim int := case tg_table_name when 'products' then 50 else 1 end; v_n int;
begin
  if exists (select 1 from settings where user_id = new.user_id and plan = 'pro'
             and (plan_expires_at is null or plan_expires_at > now())) then return new; end if;
  execute format('select count(*) from public.%I where user_id = $1', tg_table_name) into v_n using new.user_id;
  if v_n >= v_lim then raise exception 'plan_limit_%', tg_table_name; end if;
  return new;
end $$;
drop trigger if exists plan_limit_products on public.products;
create trigger plan_limit_products before insert on public.products for each row execute function public._plan_limit();
drop trigger if exists plan_limit_branches on public.branches;
create trigger plan_limit_branches before insert on public.branches for each row execute function public._plan_limit();
