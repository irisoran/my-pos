import { receiptRef } from './format'

/** يبني كائن الإيصال من صف فاتورة محفوظة في الخادم (لإعادة الطباعة أو الإرسال عبر واتساب) */
export function receiptFromSale(s, settings, branchName) {
  return {
    id: s.id,
    store: settings.store_name,
    currency: settings.currency,
    footer: settings.receipt_footer,
    branch: branchName,
    ref: s.invoice_no ? `#${s.invoice_no}` : receiptRef(s.id),
    date: s.created_at,
    cashier: s.employees?.full_name || '',
    customer: s.customers?.name || '',
    customerPhone: s.customers?.phone || '',
    items: (s.sale_items || []).map((i) => ({ name: i.product_name, quantity: Number(i.quantity), price: Number(i.unit_price), total: Number(i.line_total) })),
    subtotal: Number(s.subtotal), discount: Number(s.discount_amount), pointsDiscount: Number(s.points_discount),
    tax: Number(s.tax_amount), total: Number(s.total), paid: Number(s.amount_paid), change: Number(s.change_due),
    method: s.payment_method, pointsEarned: s.points_earned, ticket: s.note || '',
    raw: s,
  }
}
