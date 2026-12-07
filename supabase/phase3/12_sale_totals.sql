-- 12/27 حساب إجماليات الفاتورة على الخادم (من إعدادات المتجر نفسه)
create or replace function public._sale_totals(p_sale jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  s settings%rowtype; v_cust uuid := nullif(p_sale->>'customer_id', '')::uuid;
  v_dtype text := nullif(p_sale->>'discount_type', '');
  v_dv numeric := coalesce((p_sale->>'discount_value')::numeric, 0);
  v_pts int := coalesce((p_sale->>'points_redeemed')::int, 0);
  v_sub numeric; v_disc numeric := 0; v_used int := 0; v_pd numeric := 0; v_have int;
  v_net numeric; v_tax numeric; v_total numeric; v_earn int := 0;
begin
  select * into s from settings where user_id = auth.uid();
  select round(coalesce(sum((i->>'quantity')::numeric * (i->>'unit_price')::numeric), 0), 2)
    into v_sub from jsonb_array_elements(p_sale->'items') i;
  if v_dtype = 'percent' then v_disc := round(v_sub * least(v_dv, 100) / 100, 2);
  elsif v_dtype = 'fixed' then v_disc := least(v_dv, v_sub); end if;
  if v_cust is not null and v_pts > 0 and s.point_value > 0 then
    select loyalty_points into v_have from customers where id = v_cust and user_id = auth.uid() for update;
    v_used := least(v_pts, coalesce(v_have, 0));
    v_pd := least(v_used * s.point_value, v_sub - v_disc);
    v_used := ceil(v_pd / s.point_value)::int;
  end if;
  v_net := v_sub - v_disc - v_pd;
  if s.prices_include_tax then v_total := round(v_net, 2); v_tax := round(v_net - v_net / (1 + s.tax_rate / 100), 2);
  else v_tax := round(v_net * s.tax_rate / 100, 2); v_total := round(v_net + v_tax, 2); end if;
  if v_cust is not null and s.points_per_currency > 0 then v_earn := floor(v_total / s.points_per_currency)::int; end if;
  return jsonb_build_object('subtotal', v_sub, 'discount', v_disc, 'pts_used', v_used, 'pts_disc', v_pd,
    'tax', v_tax, 'total', v_total, 'earned', v_earn, 'rate', s.tax_rate);
end $$;
