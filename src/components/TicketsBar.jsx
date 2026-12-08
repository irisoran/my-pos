import { Plus, Wallet } from 'lucide-react'
import { useCart } from '../store/useCart'
import { useKitchen, kitchenStatus } from '../store/useKitchen'
import { useCatalog } from '../store/useCatalog'
import KitchenBadge from './KitchenBadge'
import { money } from '../lib/format'

const sumOf = (items) => items.reduce((s, i) => s + i.quantity * i.product.price, 0)

/** شريط علوي: السلة الحالية + كل السلال/الطاولات المعلّقة. الجاهزة من المطبخ عليها زر تحصيل مباشر. */
export default function TicketsBar({ onOpenCart, onCollect }) {
  const cart = useCart()
  const kitchen = useKitchen()
  const cur = useCatalog((s) => s.settings.currency)
  const { parked, switchTo, newTicket, ticketName, items } = cart
  if (!parked.length && !ticketName.trim()) return null

  const active = { ticketId: cart.ticketId, ticketName, items }
  return (
    <div className="flex items-stretch gap-2 overflow-x-auto border-b border-line bg-white px-3 py-2">
      <button onClick={onOpenCart} className="flex shrink-0 flex-col items-start rounded-xl border-2 border-brand bg-brand-soft px-3 py-1.5 text-start">
        <span className="text-sm font-bold">{ticketName || 'السلة الحالية'}</span>
        <span className="flex items-center gap-1.5 text-xs text-ink-soft">{items.length} · {money(sumOf(items), cur)} <KitchenBadge status={kitchenStatus(kitchen, active)} /></span>
      </button>
      {parked.map((t) => {
        const st = kitchenStatus(kitchen, t)
        return (
          <div key={t.ticketId} className={`flex shrink-0 items-stretch overflow-hidden rounded-xl border ${st === 'ready' ? 'border-brand' : 'border-line'} bg-white`}>
            <button onClick={() => { switchTo(t.ticketId); onOpenCart() }} className="flex flex-col items-start px-3 py-1.5 text-start active:bg-paper">
              <span className="text-sm font-bold">{t.ticketName || 'بدون اسم'}</span>
              <span className="flex items-center gap-1.5 text-xs text-ink-soft">{t.items.length} · {money(sumOf(t.items), cur)} <KitchenBadge status={st} /></span>
            </button>
            {st === 'ready' && (
              <button onClick={() => { switchTo(t.ticketId); onCollect() }} className="flex items-center gap-1 bg-brand px-3 text-sm font-bold text-white active:bg-brand-dark"><Wallet size={16} /> تحصيل</button>
            )}
          </div>
        )
      })}
      <button onClick={() => newTicket('')} className="flex shrink-0 items-center gap-1 rounded-xl border border-dashed border-line px-3 text-sm font-bold text-ink-soft active:bg-paper"><Plus size={16} /> جديدة</button>
    </div>
  )
}
