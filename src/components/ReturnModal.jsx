import { useMemo, useState } from 'react'
import { Minus, Plus, Undo2 } from 'lucide-react'
import Modal from './Modal'
import PinPad from './PinPad'
import { supabase } from '../lib/supabase'
import { errMsg } from '../lib/admin'
import { useSession } from '../store/useSession'
import { useCatalog } from '../store/useCatalog'
import { toast } from '../store/useToast'
import { money, num } from '../lib/format'

const REASONS = {
  pin_required: 'أدخل رمز الاسترداد',
  pin_invalid: 'رمز الاسترداد غير صحيح',
  locked: 'تم قفل الاسترداد مؤقتًا (15 دقيقة) بعد محاولات خاطئة',
  no_pin_set: 'لم يُعيَّن رمز استرداد بعد. اطلب من المدير تعيينه من «رمز الاسترداد».',
}

/** استرداد صنف أو أكثر أو الفاتورة كاملة. الكاشير يحتاج PIN الاسترداد، والمدير ينفّذ مباشرة. */
export default function ReturnModal({ sale, onClose, onDone }) {
  const employee = useSession((s) => s.employee)
  const cur = useCatalog((s) => s.settings.currency)
  const isCashier = employee.role === 'cashier'
  const items = useMemo(() => (sale.sale_items || []).map((i) => ({ ...i, avail: Number(i.quantity) - Number(i.returned_qty || 0) })).filter((i) => i.avail > 0), [sale])
  const [qty, setQty] = useState({})
  const [step, setStep] = useState('pick')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const factor = Number(sale.subtotal) > 0 ? Number(sale.total) / Number(sale.subtotal) : 1
  const refund = Math.min(items.reduce((s, i) => s + ((Number(i.line_total) * (qty[i.id] || 0)) / Number(i.quantity)) * factor, 0), Number(sale.total) - Number(sale.refunded_amount || 0))
  const chosen = items.filter((i) => qty[i.id] > 0)
  const set = (i, q) => setQty((x) => ({ ...x, [i.id]: Math.max(0, Math.min(i.avail, q)) }))

  const submit = async (pin) => {
    if (!navigator.onLine) return toast('الاسترداد يحتاج اتصالًا بالإنترنت', 'error')
    setBusy(true); setError('')
    try {
      const { data, error: e } = await supabase.rpc('return_items', {
        p_sale: sale.id, p_items: chosen.map((i) => ({ sale_item_id: i.id, quantity: qty[i.id] })), p_pin: pin || null, p_note: null,
      })
      if (e) throw e
      if (!data.ok) { setError(REASONS[data.reason] || 'تعذّر الاسترداد'); if (data.reason !== 'pin_invalid') setStep('pick'); return }
      toast(`تم الاسترداد: ${money(data.refund, cur)}${data.cash_out > 0 ? ` (نقدًا من الصندوق ${money(data.cash_out, cur)})` : ''}`, 'success')
      onDone?.(); onClose()
    } catch (e) { setError(errMsg(e)); setStep('pick') }
    finally { setBusy(false) }
  }

  const go = () => (isCashier ? setStep('pin') : submit(null))

  if (step === 'pin') {
    return (
      <Modal title="رمز الاسترداد" onClose={() => setStep('pick')}>
        <p className="mb-4 text-center text-sm text-ink-soft">أدخل رمز الاسترداد (يعطيه لك المدير) لإتمام إرجاع {money(refund, cur)}</p>
        <div className="pb-4"><PinPad onSubmit={submit} busy={busy} error={error} /></div>
      </Modal>
    )
  }

  return (
    <Modal title={`استرداد — فاتورة ${sale.invoice_no ? `#${sale.invoice_no}` : ''}`} onClose={onClose}
      footer={<button className="btn-danger mb-2 w-full py-3" disabled={busy || !chosen.length} onClick={go}><Undo2 size={18} /> {busy ? '…' : `استرداد ${money(refund, cur)}`}</button>}>
      <div className="space-y-3 pb-3">
        {error && <p className="rounded-xl bg-danger/10 p-3 text-sm font-medium text-danger">{error}</p>}
        {items.length === 0 ? <p className="py-8 text-center text-ink-soft">لا توجد كميات قابلة للاسترداد</p> : (
          <>
            <button className="btn-ghost w-full py-2 text-sm" onClick={() => setQty(Object.fromEntries(items.map((i) => [i.id, i.avail])))}>استرداد الفاتورة كاملة</button>
            <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
              {items.map((i) => (
                <li key={i.id} className="flex items-center gap-2 px-3 py-2.5">
                  <span className="min-w-0 flex-1"><span className="block truncate font-bold">{i.product_name}</span><span className="text-xs text-ink-soft">المتاح للاسترداد {num(i.avail)} × {money(i.unit_price, cur)}</span></span>
                  <button className="h-9 w-9 rounded-lg bg-paper" onClick={() => set(i, (qty[i.id] || 0) - 1)} aria-label="إنقاص"><Minus className="mx-auto" size={16} /></button>
                  <b className="w-7 text-center">{qty[i.id] || 0}</b>
                  <button className="h-9 w-9 rounded-lg bg-brand text-white" onClick={() => set(i, (qty[i.id] || 0) + 1)} aria-label="زيادة"><Plus className="mx-auto" size={16} /></button>
                </li>
              ))}
            </ul>
            <p className="text-xs text-ink-mute">تُعاد الكمية للمخزون تلقائيًا، ويُخصم المبلغ النقدي من الصندوق اليومي (Z). {isCashier ? 'سيُطلب منك رمز الاسترداد.' : 'بصفتك مديرًا لا يُطلب رمز.'}</p>
          </>
        )}
      </div>
    </Modal>
  )
}
