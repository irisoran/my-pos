-- 11/15 معاينة الصندوق قبل الإغلاق (المتوقع = افتتاح + نقد + دفعات − مرتجعات − مصاريف)
create or replace function public.shift_preview(p_shift uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare e employees; sh cash_shifts%rowtype; t jsonb;
begin
  e := pos_emp();
  if e.id is null then raise exception 'forbidden'; end if;
  select * into sh from cash_shifts where id = p_shift and user_id = auth.uid();
  if not found then raise exception 'shift_not_open'; end if;
  t := _shift_totals(sh.branch_id, sh.opened_at);
  return t || jsonb_build_object('opening', sh.opening_cash, 'returns', _shift_returns(sh.branch_id, sh.opened_at),
    'expected', sh.opening_cash + (t->>'cash')::numeric + (t->>'down')::numeric + (t->>'debts')::numeric
                - (t->>'refunds')::numeric - (t->>'expenses')::numeric);
end $$;
