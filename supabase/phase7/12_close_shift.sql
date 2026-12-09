-- 12/15 إغلاق الصندوق (Z) مع المرتجعات والمصاريف وسجل من قام بالاسترداد
create or replace function public.close_shift(p_shift uuid, p_counted numeric, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare e employees; sh cash_shifts%rowtype; t jsonb; v_exp numeric;
begin
  e := pos_emp();
  if p_counted is null or p_counted < 0 then raise exception 'counted_required'; end if;
  if e.id is null then raise exception 'forbidden'; end if;
  select * into sh from cash_shifts where id = p_shift and user_id = auth.uid() and status = 'open' for update;
  if not found then raise exception 'shift_not_open'; end if;
  if e.role <> 'general_manager' and e.branch_id is distinct from sh.branch_id then raise exception 'forbidden_branch'; end if;
  t := shift_preview(p_shift);
  v_exp := (t->>'expected')::numeric;
  update cash_shifts set status = 'closed', closed_at = now(), closed_by = e.id, cash_sales = (t->>'cash')::numeric,
    card_sales = (t->>'card')::numeric, credit_sales = (t->>'credit')::numeric, expenses_total = (t->>'expenses')::numeric,
    refunds_total = (t->>'refunds')::numeric, returns_log = t->'returns', expected_cash = v_exp,
    counted_cash = p_counted, note = coalesce(p_note, note) where id = p_shift;
  return jsonb_build_object('expected', v_exp, 'counted', p_counted, 'difference', p_counted - v_exp);
end $$;
