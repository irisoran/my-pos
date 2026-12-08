import { useState } from 'react'
import { Store } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { Segmented } from '../components/admin/ui'

/** تفعيل الجهاز: دخول بحساب المتجر، أو إنشاء حساب متجر جديد */
export default function DeviceSetup() {
  const [mode, setMode] = useState('login')
  const [f, setF] = useState({ store: '', currency: 'دج', email: '', password: '', agree: false })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))

  const submit = async (e) => {
    e.preventDefault()
    setError(''); setInfo('')
    if (!navigator.onLine) return setError('يلزم اتصال بالإنترنت لتفعيل الجهاز')
    if (mode === 'signup') {
      if (!f.store.trim()) return setError('أدخل اسم المتجر')
      if (f.password.length < 6) return setError('كلمة المرور 6 أحرف على الأقل')
      if (!f.agree) return setError('يجب الموافقة على سياسة الخصوصية')
    }
    setBusy(true)
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email: f.email.trim(), password: f.password })
        if (error) setError(/confirm/i.test(error.message) ? 'فعّل بريدك أولًا من رسالة التأكيد' : 'البريد أو كلمة المرور غير صحيحة')
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: f.email.trim(), password: f.password,
          options: { data: { store_name: f.store.trim(), currency: f.currency.trim() || 'دج' } },
        })
        if (error) setError(/registered|already/i.test(error.message) ? 'هذا البريد مسجّل مسبقًا' : error.message)
        else if (data.user && data.user.identities?.length === 0) setError('هذا البريد مسجّل مسبقًا، سجّل الدخول')
        else if (!data.session) { setInfo('تم إنشاء الحساب. افتح رسالة التأكيد في بريدك ثم سجّل الدخول.'); setMode('login') }
        // إن وُجدت جلسة فسيدخل التطبيق تلقائيًا (App يستمع لتغيّر الجلسة)
      }
    } finally { setBusy(false) }
  }

  return (
    <div className="flex h-full items-center justify-center overflow-y-auto p-6">
      <form onSubmit={submit} className="w-full max-w-sm space-y-3">
        <div className="mb-4 text-center">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand text-white"><Store size={32} /></div>
          <h1 className="text-2xl font-bold">نقطة البيع</h1>
          <p className="mt-1 text-sm text-ink-soft">{mode === 'login' ? 'سجّل الدخول بحساب المتجر لتفعيل هذا الجهاز' : 'أنشئ حساب متجرك مجانًا'}</p>
        </div>
        <Segmented value={mode} onChange={(m) => { setMode(m); setError(''); setInfo('') }} options={[['login', 'تسجيل الدخول'], ['signup', 'إنشاء حساب متجر جديد']]} />
        {mode === 'signup' && (
          <div className="grid grid-cols-3 gap-2">
            <input className="field col-span-2" placeholder="اسم المتجر" value={f.store} onChange={(e) => set('store', e.target.value)} />
            <input className="field text-center" placeholder="العملة" value={f.currency} onChange={(e) => set('currency', e.target.value)} />
          </div>
        )}
        <input className="field" dir="ltr" type="email" autoComplete="email" placeholder="البريد الإلكتروني" value={f.email} onChange={(e) => set('email', e.target.value)} required />
        <input className="field" dir="ltr" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder="كلمة المرور" value={f.password} onChange={(e) => set('password', e.target.value)} required />
        {mode === 'signup' && (
          <>
            <p className="rounded-xl bg-brand-soft p-3 text-xs leading-6 text-brand-dark">سيُنشأ لك فرع رئيسي ومدير عام برمز PIN مؤقت <b>1234</b>، وسيُطلب منك تغييره عند أول دخول. وتحصل على <b>تجربة برو مجانية لمدة 7 أيام</b> 🎁</p>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1 h-4 w-4 accent-[#0F6B4F]" checked={f.agree} onChange={(e) => set('agree', e.target.checked)} />
              <span>أوافق على <a href="/privacy" target="_blank" rel="noreferrer" className="font-bold text-brand underline">سياسة الخصوصية</a></span>
            </label>
          </>
        )}
        {info && <p className="rounded-xl bg-brand-soft p-3 text-sm font-medium text-brand-dark">{info}</p>}
        {error && <p className="text-sm font-medium text-danger">{error}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? '…' : mode === 'login' ? 'تفعيل' : 'إنشاء الحساب'}</button>
        <p className="text-center text-xs text-ink-mute"><a href="/privacy" className="underline">سياسة الخصوصية</a></p>
      </form>
    </div>
  )
}
