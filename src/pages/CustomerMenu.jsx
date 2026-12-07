import { useEffect, useMemo, useState } from 'react'
import { Lock, Plus, Minus, ShoppingBag, CheckCircle2, X } from 'lucide-react'
import { useCatalog } from '../store/useCatalog'
import { useSession } from '../store/useSession'
import { useKiosk } from '../store/useKiosk'
import { useCart } from '../store/useCart'
import { toast } from '../store/useToast'
import { loginWithPin } from '../lib/auth'
import { sendTicketToKitchen } from '../lib/kitchen'
import { money } from '../lib/format'
import { beep } from '../lib/beep'
import Modal from '../components/Modal'
import PinPad from '../components/PinPad'

/** منيو تفاعلي للزبون: يختار ويرسل للمطبخ مباشرة. الخروج مقفل برمز PIN. */
export default function CustomerMenu() {
  const { branch } = useSession()
  const { table, setTable, exit } = useKiosk()
  const { products, categories, settings, load, loaded } = useCatalog()
  const [cat, setCat] = useState('all')
  const [lines, setLines] = useState({})          // { productId: qty }
  const [note, setNote] = useState('')
  const [sheet, setSheet] = useState(false)
  const [name, setName] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [pinOpen, setPinOpen] = useState(false)
  const [pinErr, setPinErr] = useState('')
  const [pinBusy, setPinBusy] = useState(false)
  const cur = settings.currency

  useEffect(() => { if (!loaded) load(branch.id) }, [])

  const menu = useMemo(() => products.filter((p) => p.is_sellable && p.is_active && (cat === 'all' || p.category_id === cat)), [products, cat])
  const picked = useMemo(() => products.filter((p) => lines[p.id] > 0).map((p) => ({ product: p, quantity: lines[p.id] })), [products, lines])
  const total = picked.reduce((s, i) => s + i.quantity * i.product.price, 0)
  const count = picked.reduce((s, i) => s + i.quantity, 0)
  const set = (id, q) => setLines((l) => ({ ...l, [id]: Math.max(0, q) }))

  const send = async () => {
    setBusy(true)
    try {
      await sendTicketToKitchen({ branchId: branch.id, ticketName: table, items: picked, source: 'customer', note: note.trim() || null })
      useCart.getState().receiveSent(table, picked)   // تظهر على الكاشير كطاولة جاهزة للدفع
      setLines({}); setNote(''); setSheet(false); setSent(true); beep(1000, 150)
    } catch (e) { toast(e.message, 'error') }
    finally { setBusy(false) }
  }

  const tryExit = async (pin) => {
    setPinBusy(true); setPinErr('')
    try { if (await loginWithPin(branch.id, pin)) exit(); else setPinErr('رمز غير صحيح') }
    catch { setPinErr('تعذّر التحقق') }
    finally { setPinBusy(false) }
  }

  const lock = (
    <button onClick={() => { setPinErr(''); setPinOpen(true) }} aria-label="خروج الموظف" className="fixed start-3 top-3 z-30 rounded-full bg-black/10 p-2 text-ink-mute" style={{ marginTop: 'env(safe-area-inset-top)' }}><Lock size={16} /></button>
  )
  const pinModal = pinOpen && (
    <Modal title="رمز الموظف للخروج" onClose={() => setPinOpen(false)}>
      <div className="pb-4"><PinPad onSubmit={tryExit} busy={pinBusy} error={pinErr} /></div>
    </Modal>
  )

  if (!table) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
        {lock}
        <h1 className="text-3xl font-bold">أهلًا بك 👋</h1>
        <p className="text-ink-soft">أدخل رقم طاولتك أو اسمك لبدء الطلب</p>
        <input className="field max-w-xs text-center text-2xl font-bold" placeholder="طاولة 5" value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn-primary w-full max-w-xs py-4 text-lg" disabled={!name.trim()} onClick={() => { setTable(name.trim()); setSent(false) }}>ابدأ الطلب</button>
        {pinModal}
      </div>
    )
  }

  if (sent) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
        {lock}
        <CheckCircle2 size={72} className="text-brand" />
        <h1 className="text-3xl font-bold">تم إرسال طلبك!</h1>
        <p className="text-ink-soft">سيصلك قريبًا على {table}</p>
        <button className="btn-primary w-full max-w-xs py-4" onClick={() => setSent(false)}>طلب إضافي</button>
        <button className="text-sm font-bold text-ink-soft" onClick={() => { setTable(''); setName(''); setSent(false) }}>زبون جديد</button>
        {pinModal}
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col">
      {lock}
      <header className="bg-white px-4 pb-2 pt-3 text-center" style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}>
        <p className="font-bold">{settings.store_name}</p>
        <p className="text-xs text-ink-soft">{table}</p>
      </header>
      <div className="flex gap-2 overflow-x-auto bg-white px-3 pb-3">
        {[{ id: 'all', name: 'الكل', color: '#14231F' }, ...categories].map((c) => (
          <button key={c.id} onClick={() => setCat(c.id)} className={`shrink-0 rounded-full border px-5 py-2 font-bold ${cat === c.id ? 'border-transparent text-white' : 'border-line bg-white text-ink-soft'}`} style={cat === c.id ? { background: c.color } : undefined}>{c.name}</button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3 pb-28">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {menu.map((p) => (
            <div key={p.id} className="overflow-hidden rounded-2xl border border-line bg-white">
              {p.image_url ? <img src={p.image_url} alt="" loading="lazy" className="h-32 w-full object-cover" /> : <div className="flex h-32 items-center justify-center bg-paper text-4xl">🍽️</div>}
              <div className="p-3">
                <p className="line-clamp-2 font-bold leading-snug">{p.name}</p>
                <p className="mb-2 font-bold text-brand">{money(p.price, cur)}</p>
                {lines[p.id] > 0 ? (
                  <div className="flex items-center justify-between rounded-xl bg-brand-soft p-1">
                    <button className="h-9 w-9 rounded-lg bg-white" onClick={() => set(p.id, lines[p.id] - 1)} aria-label="إنقاص"><Minus className="mx-auto" size={16} /></button>
                    <b>{lines[p.id]}</b>
                    <button className="h-9 w-9 rounded-lg bg-brand text-white" onClick={() => set(p.id, lines[p.id] + 1)} aria-label="زيادة"><Plus className="mx-auto" size={16} /></button>
                  </div>
                ) : <button className="btn-primary w-full py-2" onClick={() => { set(p.id, 1); beep(700, 60) }}><Plus size={16} /> أضف</button>}
              </div>
            </div>
          ))}
        </div>
        {loaded && menu.length === 0 && <p className="py-16 text-center text-ink-soft">لا توجد وجبات</p>}
      </div>

      {count > 0 && (
        <button onClick={() => setSheet(true)} className="sheet-pad fixed inset-x-3 bottom-3 z-30 flex items-center justify-between rounded-2xl bg-brand px-5 py-4 text-lg font-bold text-white shadow-lg">
          <span className="flex items-center gap-2"><ShoppingBag /> طلبي ({count})</span><span>{money(total, cur)}</span>
        </button>
      )}

      {sheet && (
        <Modal title="طلبي" onClose={() => setSheet(false)} footer={<button className="btn-primary mb-2 w-full py-4 text-lg" disabled={busy} onClick={send}>{busy ? '…' : `إرسال الطلب · ${money(total, cur)}`}</button>}>
          <ul className="divide-y divide-line pb-2">
            {picked.map(({ product, quantity }) => (
              <li key={product.id} className="flex items-center gap-3 py-2.5">
                <span className="min-w-0 flex-1"><span className="block truncate font-bold">{product.name}</span><span className="text-sm text-ink-soft">{money(product.price * quantity, cur)}</span></span>
                <button className="h-9 w-9 rounded-lg bg-paper" onClick={() => set(product.id, quantity - 1)} aria-label="إنقاص">{quantity === 1 ? <X className="mx-auto" size={16} /> : <Minus className="mx-auto" size={16} />}</button>
                <b className="w-6 text-center">{quantity}</b>
                <button className="h-9 w-9 rounded-lg bg-brand text-white" onClick={() => set(product.id, quantity + 1)} aria-label="زيادة"><Plus className="mx-auto" size={16} /></button>
              </li>
            ))}
          </ul>
          <input className="mb-3 field" placeholder="ملاحظة للمطبخ (اختياري)" value={note} onChange={(e) => setNote(e.target.value)} />
        </Modal>
      )}
      {pinModal}
    </div>
  )
}
