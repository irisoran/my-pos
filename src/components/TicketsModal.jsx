import { Trash2, Plus, Utensils } from 'lucide-react'
import { useState } from 'react'
import Modal from './Modal'
import { useCart } from '../store/useCart'
import { useCatalog } from '../store/useCatalog'
import { money } from '../lib/format'

const sumOf = (items) => items.reduce((s, i) => s + i.quantity * i.product.price, 0)

/** الطاولات / الطلبات المعلّقة: فتح عدة فواتير والتنقل بينها */
export default function TicketsModal({ onClose }) {
  const { ticketName, items, parked, setName, newTicket, switchTo, discardParked } = useCart()
  const cur = useCatalog((s) => s.settings.currency)
  const [name, setNameInput] = useState('')

  const create = (n) => { newTicket(n.trim()); onClose() }

  return (
    <Modal title="الطاولات والطلبات" onClose={onClose}>
      <div className="space-y-4 pb-3">
        <section>
          <p className="mb-1 text-sm font-bold text-ink-soft">الطلب الحالي</p>
          <input className="field" placeholder="اسم الطاولة أو الزبون (مثال: طاولة 3)" value={ticketName} onChange={(e) => setName(e.target.value)} />
          {items.length > 0 && <p className="mt-1 text-xs text-ink-soft">{items.length} صنف · {money(sumOf(items), cur)}</p>}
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
              <li key={t.ticketId} className="flex items-center gap-2 px-3 py-2.5">
                <button className="min-w-0 flex-1 text-start" onClick={() => { switchTo(t.ticketId); onClose() }}>
                  <span className="flex items-center gap-1.5 font-bold"><Utensils size={15} className="text-brand" /> {t.ticketName || 'بدون اسم'}</span>
                  <span className="text-xs text-ink-soft">{t.items.length} صنف · {money(sumOf(t.items), cur)}</span>
                </button>
                <button className="p-2 text-danger" onClick={() => discardParked(t.ticketId)} aria-label="حذف"><Trash2 size={18} /></button>
              </li>
            ))}
            {parked.length === 0 && <li className="py-6 text-center text-sm text-ink-mute">لا توجد طلبات معلّقة</li>}
          </ul>
        </section>
      </div>
    </Modal>
  )
}
