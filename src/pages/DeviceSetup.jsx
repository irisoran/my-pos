import { useState } from 'react'
import { Store } from 'lucide-react'
import { supabase } from '../lib/supabase'

/** تفعيل الجهاز: تسجيل دخول واحد بحساب المتجر (Supabase Auth) ثم يعمل الموظفون برمز PIN */
export default function DeviceSetup() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError('')
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) setError(navigator.onLine ? 'البريد أو كلمة المرور غير صحيحة' : 'يلزم اتصال بالإنترنت لتفعيل الجهاز أول مرة')
    setBusy(false)
  }

  return (
    <div className="flex h-full items-center justify-center p-6">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand text-white"><Store size={32} /></div>
          <h1 className="text-2xl font-bold">تفعيل الجهاز</h1>
          <p className="mt-1 text-sm text-ink-soft">سجّل الدخول بحساب المتجر مرة واحدة على هذا الجهاز</p>
        </div>
        <input className="field" dir="ltr" type="email" placeholder="البريد الإلكتروني" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input className="field" dir="ltr" type="password" placeholder="كلمة المرور" value={password} onChange={(e) => setPassword(e.target.value)} required />
        {error && <p className="text-sm font-medium text-danger">{error}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? '…' : 'تفعيل'}</button>
      </form>
    </div>
  )
}
