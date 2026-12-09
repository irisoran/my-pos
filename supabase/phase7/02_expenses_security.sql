-- 2/15 أمان المصاريف + دالة تسجيل مصروف (لأي موظف في فرعه)
alter table public.expenses enable row level security;
revoke all on public.expenses from anon, authenticated;
grant select on public.expenses to authenticated;
create policy tenant_select on public.expenses for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.add_expense(
  p_branch uuid, p_amount numeric, p_category text default 'أخرى', p_note text default null, p_from_drawer boolean default true)
returns uuid language plpgsql security definer set search_path = public as $$
declare e employees; v uuid;
begin
  e := pos_emp();
  if e.id is null then raise exception 'forbidden'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'invalid_amount'; end if;
  if not exists (select 1 from branches where id = p_branch and user_id = auth.uid())
     or (e.role <> 'general_manager' and e.branch_id is distinct from p_branch) then
    raise exception 'forbidden_branch'; end if;
  insert into expenses (branch_id, employee_id, category, amount, note, from_drawer)
  values (p_branch, e.id, coalesce(nullif(trim(p_category), ''), 'أخرى'), p_amount, nullif(trim(p_note), ''), p_from_drawer)
  returning id into v;
  return v;
end $$;
