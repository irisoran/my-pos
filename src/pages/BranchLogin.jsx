import { useEffect, useState } from 'react'
import { Building2, Warehouse, ChevronLeft, ArrowRight } from 'lucide-react'
import { get, set } from 'idb-keyval'
import { supabase } from '../lib/supabase'
import { loginWithPin } from '../lib/auth'
import { useSession } from '../store/useSession'
import PinPad from '../components/PinPad'

export default function BranchLogin() {
  const { branch, setBranch, setEmployee } = useSession()
  const [branches, setBranches] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        if (!navigator.onLine) throw new Error('offline')
        const { data, error } = await supabase.from('branches').select('id, name, address, is_warehouse').eq('is_active', true).order('name')
        if (error) throw error
        await set('branches', data)
        if (alive) setBranches(data)
      } catch {
        if (alive) setBranches((await get('branches')) || [])
      } finally { if (alive) setLoading(false) }
    })()
    return () => { alive = false }
  }, [])

  const submitPin = async (pin) => {
    setBusy(true); setError('')
    try {
      const emp = await loginWithPin(branch.id, pin)
      if (emp) setEmployee(emp)
      else setError(navigator.onLine ? 'رمز PIN غير صحيح' : 'رمز غير صحيح أو لم يسبق لك الدخول على هذا الجهاز')
    } catch { setError('حدث خطأ، حاول مجددًا') }
    finally { setBusy(false) }
  }

  if (branch) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-6">
        <button onClick={() => useSession.getState().changeBranch()} className="mb-6 flex items-center gap-1 self-start text-sm font-bold text-ink-soft"><ArrowRight size={18} /> تغيير الفرع</button>
        <h1 className="mb-1 text-2xl font-bold">{branch.name}</h1>
        <p className="mb-8 text-ink-soft">أدخل رمز PIN الخاص بك</p>
        <PinPad onSubmit={submitPin} busy={busy} error={error} />
      </div>
    )
  }

  return (
    <div className="mx-auto flex h-full max-w-md flex-col justify-center p-6">
      <h1 className="mb-1 text-2xl font-bold">اختر الفرع</h1>
      <p className="mb-6 text-ink-soft">الفرع الذي تعمل فيه على هذا الجهاز</p>
      {loading && <p className="py-10 text-center text-ink-soft">جارٍ التحميل…</p>}
      {!loading && branches.length === 0 && <p className="rounded-xl bg-amber-pos/15 p-4 text-sm font-medium text-[#8A5A00]">لا توجد فروع. أضف فرعًا في Supabase، أو اتصل بالإنترنت لأول تحميل.</p>}
      <ul className="space-y-3">
        {branches.map((b) => (
          <li key={b.id}>
            <button onClick={() => setBranch({ id: b.id, name: b.name })} className="flex w-full items-center gap-4 rounded-2xl border border-line bg-white p-4 text-start active:bg-brand-soft">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-soft text-brand">{b.is_warehouse ? <Warehouse /> : <Building2 />}</span>
              <span className="flex-1"><span className="block text-lg font-bold">{b.name}</span><span className="block text-sm text-ink-soft">{b.address || (b.is_warehouse ? 'مستودع' : 'فرع')}</span></span>
              <ChevronLeft className="text-ink-mute" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
