import { queueSale } from './sync'
import { receiptRef } from './format'
import { isCashless } from './payments'
import { useCatalog } from '../store/useCatalog'
import { useSync } from '../store/useSync'

/**
 * إتمام البيع: (1) حفظ الفاتورة محليًا أولًا (لا تضيع أبدًا) (2) تحديث المخزون محليًا
 * (3) محاولة المزامنة فورًا دون انتظار. الإيصال يُبنى من البيانات المحلية.
 */
export async function completeSale({ cart, totals, method, paid, branch, employee }) {
  const { settings } = useCatalog.getState()
  const id = crypto.randomUUID()
  const createdAt = new Date().toISOString()
  const amountPaid = isCashless(method) ? totals.total : paid
  const debt = method === 'credit' ? Math.max(totals.total - amountPaid, 0) : 0

  const payload = {
    id,
    branch_id: branch.id,
    employee_id: employee.id,
    customer_id: cart.customer?.id ?? null,
    payment_method: method,
    amount_paid: amountPaid,
    discount_type: cart.discountType,
    discount_value: cart.discountValue,
    points_redeemed: totals.pointsUsed,
    note: cart.ticketName?.trim() || null,
    created_at: createdAt,
    items: cart.items.map((i) => ({ product_id: i.product.id, quantity: i.quantity, unit_price: i.product.price })),
  }

  const receipt = buildReceipt()
  await queueSale({ ...payload, _receipt: receipt })
  await useCatalog.getState().applySale({
    items: cart.items,
    customerId: cart.customer?.id,
    pointsUsed: totals.pointsUsed,
    pointsEarned: totals.pointsEarned,
    debt,
  })
  const sync = useSync.getState()
  await sync.refreshPending()
  sync.sync() // بدون await

  return receipt

  function buildReceipt() {
    return {
    id,
    store: settings.store_name,
    currency: settings.currency,
    footer: settings.receipt_footer,
    branch: branch.name,
    ref: receiptRef(id),
    date: createdAt,
    cashier: employee.full_name,
    customer: cart.customer?.name,
    customerPhone: cart.customer?.phone || '',
    items: cart.items.map((i) => ({ name: i.product.name, quantity: i.quantity, price: i.product.price, total: i.quantity * i.product.price })),
    subtotal: totals.subtotal,
    discount: totals.discount,
    pointsDiscount: totals.pointsDiscount,
    tax: totals.tax,
    total: totals.total,
    paid: amountPaid,
    change: method === 'cash' ? Math.max(amountPaid - totals.total, 0) : 0,
    method,
    pointsEarned: totals.pointsEarned,
    ticket: cart.ticketName?.trim() || '',
    }
  }
}
