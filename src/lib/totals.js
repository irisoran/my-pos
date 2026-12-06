import { round2 as r2 } from './format'

/** نفس منطق الدالة create_sale في السيرفر — يجب أن يبقيا متطابقين */
export function computeTotals({ items, discountType, discountValue = 0, pointsRedeemed = 0, customer, settings }) {
  const subtotal = r2(items.reduce((s, i) => s + i.quantity * i.product.price, 0))

  let discount = 0
  if (discountType === 'percent') discount = r2((subtotal * Math.min(discountValue, 100)) / 100)
  else if (discountType === 'fixed') discount = Math.min(discountValue, subtotal)

  let pointsUsed = 0
  let pointsDiscount = 0
  const pv = Number(settings.point_value) || 0
  if (customer && pointsRedeemed > 0 && pv > 0) {
    pointsUsed = Math.min(pointsRedeemed, customer.loyalty_points)
    pointsDiscount = Math.min(pointsUsed * pv, subtotal - discount)
    pointsUsed = Math.ceil(pointsDiscount / pv)
  }

  const net = subtotal - discount - pointsDiscount
  const rate = Number(settings.tax_rate) || 0
  let tax, total
  if (settings.prices_include_tax) {
    total = r2(net)
    tax = r2(net - net / (1 + rate / 100))
  } else {
    tax = r2((net * rate) / 100)
    total = r2(net + tax)
  }

  const ppc = Number(settings.points_per_currency) || 0
  const pointsEarned = customer && ppc > 0 ? Math.floor(total / ppc) : 0

  return { subtotal, discount, pointsUsed, pointsDiscount, tax, total, pointsEarned }
}
