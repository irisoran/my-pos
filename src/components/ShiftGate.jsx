import { useState } from 'react'
import { Lock, Unlock, Calculator } from 'lucide-react'
import { run } from '../lib/admin'
import { useShift } from '../store/useShift'
import { useCatalog } from '../store/useCatalog'
import CashCounter from './CashCounter'

/** نافذة إجبارية: لا بيع قبل فتح الصندوق وإدخال رصيد الافتتاح */
export default function ShiftGate({ branch, employee, onLogout }) {
  const status = useShift((s) => s.status)
  const cur = useCatalog((s) => s.settings.currency)
  const [amount, setAmount] = useState('')
  const [counter, setCounter] = useState(false)
  const [busy, setBusy] = useState(false)

  const open = async () => {
    setBusy(true)
    await run(() => useShift.getState().open(branch.id, Number(amount) || 0, employee.id), 'تم فتح الصندوق')
    setBusy(false)
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-paper p-6">
      <div className="w-full max-w-sm space-y-4">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-pos/20 text-[#8A5A00]"><Lock size={30} /></div>
          <h1 className="text-2xl font-bold">الصندوق مغلق</h1>
          <p className="mt-1 text-sm text-ink-soft">عُدّ النقود الموجودة في الدرج وأدخل رصيد الافتتاح لبدء البيع</p>
        </div>
        {status === 'unknown' ? <p className="py-6 text-center text-ink-soft">جارٍ التحقق من الوردية…</p> : (
          <>
            <input autoFocus className="field text-center text-3xl font-bold" inputMode="decimal" placeholder={`0 ${cur}`} value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
            <button className="btn-ghost w-full py-2" onClick={() => setCounter(!counter)}><Calculator size={18} /> {counter ? 'إخفاء العدّاد' : 'عدّ بالفئات'}</button>
            {counter && <CashCounter onTotal={(t) => setAmount(t ? String(t) : '')} />}
            {!navigator.onLine && <p className="rounded-xl bg-amber-pos/15 p-3 text-sm font-medium text-[#8A5A00]">بدون إنترنت: سيُسجَّل الافتتاح على الجهاز ويُرفع تلقائيًا بوقته الفعلي.</p>}
            <button className="btn-primary w-full py-4 text-lg" disabled={busy || amount === ''} onClick={open}><Unlock size={20} /> {busy ? '…' : 'فتح الصندوق'}</button>
          </>
        )}
        <button className="w-full text-sm font-bold text-ink-soft" onClick={onLogout}>خروج ({employee.full_name})</button>
      </div>
    </div>
  )
}
