-- 23/27 فتح الصندوق
create or replace function public.open_shift(p_branch uuid, p_opening numeric default 0) returns uuid
language plpgsql security definer set search_path = public as $$
declare e employees; v_id uuid;
begin
  e := pos_emp();
  if e.id is null then raise exception 'forbidden'; end if;
  if not exists (select 1 from branches where id = p_branch and user_id = auth.uid())
     or (e.role <> 'general_manager' and e.branch_id is distinct from p_branch) then
    raise exception 'forbidden_branch'; end if;
  insert into cash_shifts (branch_id, opened_by, opening_cash)
  values (p_branch, e.id, greatest(coalesce(p_opening, 0), 0)) returning id into v_id;
  return v_id;  -- خطأ 23505 = يوجد صندوق مفتوح لهذا الفرع
end $$;
