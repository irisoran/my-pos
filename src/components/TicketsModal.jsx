import { Trash2, Plus, Utensils, Wallet, Eye } from 'lucide-react'
import { useState } from 'react'
import Modal from './Modal'
import { useCart } from '../store/useCart'
import { useCatalog } from '../store/useCatalog'
import { money } from '../lib/format'
import { useKitchen, kitchenStatus } from '../store/useKitchen'
import KitchenBadge from './KitchenBadge'

const sumOf = (items) => items.reduce((s, i) => s + i.quantity * i.product.price, 0)

/** الطاولات / الطلبات المعلّقة: فتح عدة فواتير والتنقل بينها */
export default function TicketsModal({ onClose, onCollect }) {
  const { ticketName, items, parked, setName, newTicket, switchTo, discardParked } = useCart()
  const cur = useCatalog((s) => s.settings.currency)
  const [name, setNameInput] = useState('')
  const kitchen = useKitchen()
  const current = useCart((c) => ({ ticketId: c.ticketId, ticketName: c.ticketName }))
  const collect = (id) => { if (id) useCart.getState().switchTo(id); onClose(); onCollect?.() }

  const create = (n) => { newTicket(n.trim()); onClose() }

  return (
    <Modal title="الطاولات والطلبات" onClose={onClose}>
      <div className="space-y-4 pb-3">
        <section>
          <p className="mb-1 text-sm font-bold text-ink-soft">الطلب الحالي</p>
          <input className="field" placeholder="اسم الطاولة أو الزبون (مثال: طاولة 3)" value={ticketName} onChange={(e) => setName(e.target.value)} />
          {items.length > 0 && (
            <div className="mt-2 flex items-center gap-2 text-xs text-ink-soft">
              <span>{items.length} صنف · {money(sumOf(items), cur)}</span><KitchenBadge status={kitchenStatus(kitchen, current)} />
              <button className="ms-auto flex items-center gap-1 rounded-lg bg-brand px-3 py-1.5 font-bold text-white" onClick={() => collect(null)}><Wallet size={14} /> تحصيل الدفع</button>
            </div>
          )}
        </section>

        <section>
          <p className="mb-2 text-sm font-bold text-ink-soft">طلب / طاولة جديدة</p>
          <div className="mb-2 grid grid-cols-6 gap-1.5">
            {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
              <button key={n} onClick={() => create(`طاولة ${n}`)} className="rounded-lg bg-paper py-2 font-bold active:bg-brand-soft">{n}</button>
            ))}
          </div>
          <div className="flex gap-2">
            <input className="field" placeholder="أو اسم زبون / طلب سفري" value={name} onChange={(e) => setNameInput(e.target.value)} />
            <button className="btn-primary px-4" onClick={() => create(name)}><Plus size={20} /></button>
          </div>
        </section>

        <section>
          <p className="mb-2 text-sm font-bold text-ink-soft">المعلّقة ({parked.length})</p>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
            {parked.map((t) => (
              <li key={t.ticketId} className="space-y-2 px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="flex min-w-0 flex-1 items-center gap-1.5 font-bold"><Utensils size={15} className="shrink-0 text-brand" /><span className="truncate">{t.ticketName || 'بدون اسم'}</span></span>
                  <KitchenBadge status={kitchenStatus(kitchen, t)} />
                  <button className="p-1.5 text-danger" onClick={() => discardParked(t.ticketId)} aria-label="حذف"><Trash2 size={18} /></button>
                </div>
                <div className="flex items-center gap-2">
                  <span className="flex-1 text-xs text-ink-soft">{t.items.length} صنف · {money(sumOf(t.items), cur)}</span>
                  <button className="flex items-center gap-1 rounded-lg bg-paper px-3 py-1.5 text-sm font-bold" onClick={() => { switchTo(t.ticketId); onClose() }}><Eye size={15} /> عرض الفاتورة</button>
                  <button className="flex items-center gap-1 rounded-lg bg-brand px-3 py-1.5 text-sm font-bold text-white" onClick={() => collect(t.ticketId)}><Wallet size={15} /> تحصيل الدفع</button>
                </div>
              </li>
            ))}
            {parked.length === 0 && <li className="py-6 text-center text-sm text-ink-mute">لا توجد طلبات معلّقة</li>}
          </ul>
        </section>
      </div>
    </Modal>
  )
}
