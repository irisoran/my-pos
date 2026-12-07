import { useState } from 'react'
import { KeyRound } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { must, errMsg } from '../lib/admin'
import { updateOfflinePin, logoutEmployee } from '../lib/auth'
import { useSession } from '../store/useSession'
import PinPad from '../components/PinPad'

// رمز ضعيف: 1234 أو أرقام متكررة أو متسلسلة
const weak = (p) => p === '1234' || /^(\d)\1+$/.test(p) || '0123456789'.includes(p) || '9876543210'.includes(p)

/** يظهر إجباريًا للمدير الجديد (must_change_pin) قبل أي شاشة أخرى */
export default function ChangePin() {
  const { employee, branch, setEmployee, logout } = useSession()
  const [first, setFirst] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (pin) => {
    setError('')
    if (!first) {
      if (weak(pin)) return setError('رمز ضعيف أو متوقع، اختر رمزًا آخر')
      return setFirst(pin)
    }
    if (pin !== first) { setFirst(null); return setError('الرمزان غير متطابقين، أعد المحاولة') }
    setBusy(true)
    try {
      must(await supabase.rpc('admin_set_pin', { p_employee: employee.id, p_pin: pin }))
      await updateOfflinePin(branch.id, employee, pin)
      setEmployee({ ...employee, must_change_pin: false })
    } catch (e) {
      setFirst(null)
      setError(errMsg(e))
    } finally { setBusy(false) }
  }

  return (
    <div className="flex h-full flex-col items-center justify-center p-6">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-pos/20 text-[#8A5A00]"><KeyRound size={28} /></div>
      <h1 className="mb-1 text-2xl font-bold">{first ? 'أعد إدخال الرمز' : 'عيّن رمز PIN جديدًا'}</h1>
      <p className="mb-8 max-w-xs text-center text-sm text-ink-soft">
        الرمز الحالي (1234) مؤقت ومعروف للجميع. اختر رمزًا من 4 إلى 6 أرقام لا يعرفه غيرك.
      </p>
      <PinPad onSubmit={submit} busy={busy} error={error} />
      <button onClick={async () => { await logoutEmployee(employee.id); logout() }} className="mt-8 text-sm font-bold text-ink-soft">خروج</button>
    </div>
  )
}
