import { useMemo, useState } from 'react'
import { Search, UserPlus, Star } from 'lucide-react'
import Modal from './Modal'
import UpgradeModal from './UpgradeModal'
import { usePro } from '../lib/plan'
import { FREE_LIMITS } from '../lib/config'
import { supabase } from '../lib/supabase'
import { useCatalog } from '../store/useCatalog'
import { useCart } from '../store/useCart'
import { toast } from '../store/useToast'
import { money } from '../lib/format'

export default function CustomerPicker({ onClose }) {
  const customers = useCatalog((s) => s.customers)
  const addCustomer = useCatalog((s) => s.addCustomer)
  const currency = useCatalog((s) => s.settings.currency)
  const setCustomer = useCart((s) => s.setCustomer)
  const [q, setQ] = useState('')
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({ name: '', phone: '' })
  const [busy, setBusy] = useState(false)
  const [upgrade, setUpgrade] = useState(false)
  const pro = usePro()

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return (s ? customers.filter((c) => c.name.toLowerCase().includes(s) || (c.phone || '').includes(s)) : customers).slice(0, 50)
  }, [q, customers])

  const choose = (c) => { setCustomer(c); onClose() }

  const create = async () => {
    if (!pro && customers.length >= FREE_LIMITS.customers) return setUpgrade(true)
    if (!navigator.onLine) return toast('إضافة عميل جديد تحتاج اتصالًا بالإنترنت', 'error')
    if (!form.name.trim()) return toast('أدخل اسم العميل', 'error')
    setBusy(true)
    const { data, error } = await supabase.from('customers').insert({ name: form.name.trim(), phone: form.phone.trim() || null }).select().single()
    setBusy(false)
    if (error) return toast(error.code === '23505' ? 'رقم الهاتف مسجّل لعميل آخر' : 'تعذّر إضافة العميل', 'error')
    await addCustomer(data)
    choose(data)
  }

  return (
    <Modal title={creating ? 'عميل جديد' : 'اختيار عميل'} onClose={onClose}>
      {creating ? (
        <div className="space-y-3 pb-2">
          <input autoFocus className="field" placeholder="الاسم" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input className="field" inputMode="tel" dir="ltr" placeholder="رقم الهاتف" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <div className="flex gap-2">
            <button className="btn-ghost flex-1" onClick={() => setCreating(false)}>رجوع</button>
            <button className="btn-primary flex-1" disabled={busy} onClick={create}>{busy ? '…' : 'حفظ واختيار'}</button>
          </div>
        </div>
      ) : (
        <>
          <div className="relative mb-3">
            <Search size={18} className="absolute start-3 top-1/2 -translate-y-1/2 text-ink-mute" />
            <input autoFocus className="field ps-10" placeholder="بحث بالاسم أو الهاتف" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <button className="btn-ghost mb-3 w-full" onClick={() => { setForm({ name: '', phone: /^\d+$/.test(q) ? q : '' }); setCreating(true) }}><UserPlus size={18} /> عميل جديد</button>
          <ul className="divide-y divide-line">
            {list.map((c) => (
              <li key={c.id}>
                <button onClick={() => choose(c)} className="flex w-full items-center justify-between gap-3 py-3 text-start active:bg-paper">
                  <span>
                    <span className="block font-bold">{c.name}</span>
                    <span dir="ltr" className="block text-start text-sm text-ink-soft">{c.phone || '—'}</span>
                  </span>
                  <span className="text-end text-sm">
                    <span className="flex items-center justify-end gap-1 font-bold text-brand"><Star size={14} /> {c.loyalty_points}</span>
                    {Number(c.balance) > 0 && <span className="block text-danger">دين: {money(c.balance, currency)}</span>}
                  </span>
                </button>
              </li>
            ))}
            {list.length === 0 && <li className="py-8 text-center text-ink-soft">لا يوجد عملاء مطابقون</li>}
          </ul>
        </>
      )}
      {upgrade && <UpgradeModal reason={`الباقة المجانية تسمح بـ ${FREE_LIMITS.customers} زبونًا فقط.`} onClose={() => setUpgrade(false)} />}
    </Modal>
  )
}
