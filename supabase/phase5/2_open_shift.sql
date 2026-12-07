-- 2/6 فتح الصندوق: يقبل وقت الفتح الفعلي (للمزامنة بعد انقطاع) والموظف بدون جلسة PIN
drop function if exists public.open_shift(uuid, numeric);
create or replace function public.open_shift(
  p_branch uuid, p_opening numeric default 0, p_opened_at timestamptz default null, p_employee uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare e employees; v_id uuid; v_at timestamptz := now();
begin
  e := pos_emp();
  if e.id is null and p_employee is not null then
    select * into e from employees where id = p_employee and user_id = auth.uid() and is_active;
  end if;
  if e.id is null then raise exception 'forbidden'; end if;
  if not exists (select 1 from branches where id = p_branch and user_id = auth.uid())
     or (e.role <> 'general_manager' and e.branch_id is distinct from p_branch) then
    raise exception 'forbidden_branch'; end if;
  if p_opened_at < now() and p_opened_at > now() - interval '3 days' then v_at := p_opened_at; end if;
  insert into cash_shifts (branch_id, opened_by, opening_cash, opened_at)
  values (p_branch, e.id, greatest(coalesce(p_opening, 0), 0), v_at) returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.open_shift(uuid, numeric, timestamptz, uuid) from public, anon;
grant execute on function public.open_shift(uuid, numeric, timestamptz, uuid) to authenticated;
