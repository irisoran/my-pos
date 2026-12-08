-- 2/11 حدود الباقة المجانية بعد التجربة: 30 منتجًا، 20 زبونًا، فرع واحد، كاشير واحد
create or replace function public._plan_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_lim int := case tg_table_name when 'products' then 30 when 'customers' then 20 else 1 end; v_n int;
begin
  if exists (select 1 from settings where user_id = new.user_id and plan = 'pro'
             and (plan_expires_at is null or plan_expires_at > now())) then return new; end if;
  if tg_table_name = 'employees' then
    if new.role = 'general_manager' then return new; end if;
    select count(*) into v_n from employees where user_id = new.user_id and role <> 'general_manager' and is_active;
  else
    execute format('select count(*) from public.%I where user_id = $1', tg_table_name) into v_n using new.user_id;
  end if;
  if v_n >= v_lim then raise exception 'plan_limit_%', tg_table_name; end if;
  return new;
end $$;

drop trigger if exists plan_limit_customers on public.customers;
create trigger plan_limit_customers before insert on public.customers for each row execute function public._plan_limit();
drop trigger if exists plan_limit_employees on public.employees;
create trigger plan_limit_employees before insert on public.employees for each row execute function public._plan_limit();
