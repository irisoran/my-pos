import { useState } from 'react'
import { Minus, Plus, Trash2, User, X, Percent, ChevronDown, Utensils, ChefHat, PauseCircle } from 'lucide-react'
import { useCart } from '../store/useCart'
import { useCatalog } from '../store/useCatalog'
import { useTotals } from '../lib/useTotals'
import { money, num } from '../lib/format'
import DiscountModal from './DiscountModal'
import CustomerPicker from './CustomerPicker'
import TicketsModal from './TicketsModal'
import HoldModal from './HoldModal'
import { useSession } from '../store/useSession'
import { sendTicketToKitchen } from '../lib/kitchen'
import { toast } from '../store/useToast'

export default function Cart({ onCheckout, onCollapse }) {
  const { items, setQty, remove, clear, customer, setCustomer, discountType, discountValue, ticketName, ticketId, sent, parked } = useCart()
  const branch = useSession((s) => s.branch)
  const currency = useCatalog((s) => s.settings.currency)
  const totals = useTotals()
  const [discountOpen, setDiscountOpen] = useState(false)
  const [customerOpen, setCustomerOpen] = useState(false)
  const [ticketsOpen, setTicketsOpen] = useState(false)
  const [sending, setSending] = useState(false)
  const [holdOpen, setHoldOpen] = useState(false)
  const unsent = items.map((i) => ({ product: i.product, quantity: i.quantity - (sent[i.product.id] || 0) })).filter((i) => i.quantity > 0)

  const hold = () => {
    if (!ticketName.trim()) return setHoldOpen(true)
    useCart.getState().newTicket('')
    onCollapse?.()
  }

  const sendKitchen = async () => {
    if (!ticketName.trim()) { toast('سمِّ الطلب أولًا (طاولة أو اسم الزبون)', 'error'); setTicketsOpen(true); return }
    setSending(true)
    try {
      await sendTicketToKitchen({ branchId: branch.id, ticketName, ticketId, items: unsent })
      useCart.getState().markSent()
      toast('أُرسل للمطبخ ✓', 'success')
    } catch (e) { toast(e.message, 'error') }
    finally { setSending(false) }
  }

  return (
    <div className="flex h-full flex-col bg-white">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <button onClick={onCollapse} className="flex items-center gap-1 font-bold md:hidden"><ChevronDown size={20} /> السلة</button>
        <h2 className="hidden font-bold md:block">السلة</h2>
        {items.length > 0 && <button onClick={clear} className="flex items-center gap-1 text-sm font-medium text-danger"><Trash2 size={16} /> تفريغ</button>}
      </div>

      <div className="flex items-center gap-2 border-b border-line bg-paper px-4 py-2">
        <button onClick={() => setTicketsOpen(true)} className="flex min-w-0 flex-1 items-center gap-2 rounded-xl bg-white px-3 py-2 text-start text-sm font-bold">
          <Utensils size={16} className="shrink-0 text-brand" /><span className="truncate">{ticketName || 'طلب جديد (بدون اسم)'}</span>
        </button>
        <button onClick={() => setTicketsOpen(true)} className="shrink-0 rounded-xl bg-white px-3 py-2 text-sm font-bold">طاولات ({parked.length})</button>
      </div>

      <div className="flex gap-2 border-b border-line px-4 py-2">
        <button onClick={() => setCustomerOpen(true)} className="flex min-w-0 flex-1 items-center gap-2 rounded-xl bg-paper px-3 py-2 text-start text-sm font-bold">
          <User size={16} className="shrink-0 text-brand" />
          <span className="truncate">{customer ? customer.name : 'إضافة عميل'}</span>
          {customer && <span className="ms-auto shrink-0 text-xs text-brand">{customer.loyalty_points} نقطة</span>}
        </button>
        {customer && <button onClick={() => setCustomer(null)} aria-label="إزالة العميل" className="rounded-xl bg-paper px-2.5"><X size={16} /></button>}
        <button onClick={() => setDiscountOpen(true)} className={`flex items-center gap-1 rounded-xl px-3 py-2 text-sm font-bold ${discountType ? 'bg-amber-pos/20 text-[#8A5A00]' : 'bg-paper'}`}>
          <Percent size={16} /> {discountType ? (discountType === 'percent' ? `${discountValue}%` : num(discountValue)) : 'خصم'}
        </button>
      </div>

      <ul className="flex-1 divide-y divide-line overflow-y-auto">
        {items.length === 0 && <li className="px-6 py-16 text-center text-ink-soft">السلة فارغة — اختر منتجًا أو امسح باركود</li>}
        {items.map(({ product, quantity }) => (
          <li key={product.id} className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{product.name}{(sent[product.id] || 0) >= quantity && <span className="ms-1.5 rounded bg-brand-soft px-1.5 py-0.5 text-[10px] text-brand-dark">أُرسل</span>}</p>
              <p className="text-sm text-ink-soft">{money(product.price, currency)}</p>
            </div>
            <div className="flex items-center gap-1">
              <button onClick={() => setQty(product.id, quantity - 1)} className="flex h-9 w-9 items-center justify-center rounded-lg bg-paper active:bg-line" aria-label="إنقاص">{quantity === 1 ? <Trash2 size={16} className="text-danger" /> : <Minus size={16} />}</button>
              <input
                inputMode="decimal"
                value={quantity}
                onChange={(e) => { const v = Number(e.target.value.replace(/[^\d.]/g, '')); if (!Number.isNaN(v)) setQty(product.id, v) }}
                className="h-9 w-12 rounded-lg border border-line text-center font-bold"
              />
              <button onClick={() => setQty(product.id, quantity + 1)} className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-white active:bg-brand-dark" aria-label="زيادة"><Plus size={16} /></button>
            </div>
            <p className="w-20 text-end font-bold">{num(quantity * product.price)}</p>
          </li>
        ))}
      </ul>

      <div className="sheet-pad space-y-1.5 border-t border-line bg-paper px-4 pt-3 text-sm">
        <div className="flex justify-between"><span className="text-ink-soft">المجموع</span><span>{money(totals.subtotal, currency)}</span></div>
        {totals.discount > 0 && <div className="flex justify-between text-danger"><span>الخصم</span><span>- {money(totals.discount, currency)}</span></div>}
        {totals.tax > 0 && <div className="flex justify-between"><span className="text-ink-soft">الضريبة</span><span>{money(totals.tax, currency)}</span></div>}
        <div className="flex justify-between pb-2 text-xl font-bold"><span>الإجمالي</span><span>{money(totals.total, currency)}</span></div>
        {items.length > 0 && (
          <div className="mb-2 flex gap-2">
            <button className="btn-ghost flex-1" onClick={hold}><PauseCircle size={18} /> تعليق</button>
            {unsent.length > 0 && <button className="btn-ghost flex-1" disabled={sending} onClick={sendKitchen}><ChefHat size={18} /> {sending ? '…' : `للمطبخ (${unsent.reduce((n, i) => n + i.quantity, 0)})`}</button>}
          </div>
        )}
        <button className="btn-primary w-full py-4 text-lg" disabled={items.length === 0} onClick={onCheckout}>دفع {items.length > 0 && money(totals.total, currency)}</button>
      </div>

      {discountOpen && <DiscountModal currency={currency} onClose={() => setDiscountOpen(false)} />}
      {ticketsOpen && <TicketsModal onClose={() => setTicketsOpen(false)} onCollect={onCheckout} />}
      {holdOpen && <HoldModal onClose={() => setHoldOpen(false)} onHeld={() => onCollapse?.()} />}
      {customerOpen && <CustomerPicker onClose={() => setCustomerOpen(false)} />}
    </div>
  )
}
