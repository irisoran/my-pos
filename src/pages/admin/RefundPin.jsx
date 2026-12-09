import { useState } from 'react'
import { ShieldCheck, KeyRound } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useLoad, run, must } from '../../lib/admin'
import { dateTime } from '../../lib/format'
import { Field, Loading, ErrorBox } from '../../components/admin/ui'

/** رمز PIN الاسترداد: مستقل عن رموز الدخول، يُنشئه ويغيّره المدير العام أو المشرف فقط */
export default function RefundPin() {
  const { data, loading, error, reload } = useLoad(async () => must(await supabase.rpc('refund_pin_status')))
  const [pin, setPin] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  if (loading && !data) return <Loading />
  if (error) return <ErrorBox message={error} onRetry={reload} />

  const valid = /^\d{4,6}$/.test(pin) && pin === again
  const save = async () => {
    setBusy(true)
    const ok = await run(async () => must(await supabase.rpc('set_refund_pin', { p_pin: pin })), 'تم حفظ رمز الاسترداد')
    setBusy(false)
    if (ok) { setPin(''); setAgain(''); reload() }
  }

  return (
    <div className="mx-auto max-w-md space-y-4">
      <section className="flex items-start gap-3 rounded-2xl border border-line bg-white p-4">
        <ShieldCheck className={data.set ? 'text-brand' : 'text-[#8A5A00]'} />
        <div>
          <p className="font-bold">{data.set ? 'رمز الاسترداد مُفعَّل' : 'لم يُعيَّن رمز الاسترداد بعد'}</p>
          <p className="text-sm text-ink-soft">{data.set ? `آخر تغيير: ${dateTime(data.updated_at)}${data.by ? ` بواسطة ${data.by}` : ''}` : 'بدونه لا يستطيع الكاشير تنفيذ أي استرداد.'}</p>
        </div>
      </section>

      <section className="space-y-3 rounded-2xl border border-line bg-white p-4">
        <p className="flex items-center gap-2 font-bold"><KeyRound size={18} /> {data.set ? 'تغيير الرمز' : 'إنشاء الرمز'}</p>
        <Field label="الرمز الجديد (4 إلى 6 أرقام)"><input dir="ltr" inputMode="numeric" maxLength={6} className="field text-center text-xl tracking-widest" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} /></Field>
        <Field label="أعد كتابة الرمز"><input dir="ltr" inputMode="numeric" maxLength={6} className="field text-center text-xl tracking-widest" value={again} onChange={(e) => setAgain(e.target.value.replace(/\D/g, ''))} /></Field>
        {again && pin !== again && <p className="text-sm font-medium text-danger">الرمزان غير متطابقين</p>}
        <button className="btn-primary w-full" disabled={!valid || busy} onClick={save}>{busy ? '…' : 'حفظ الرمز'}</button>
      </section>

      <ul className="space-y-1 rounded-2xl bg-paper p-4 text-sm text-ink-soft">
        <li>• يُطلب من الكاشير فقط عند أي استرداد، أما المدير العام والمشرف فينفّذان مباشرة.</li>
        <li>• بعد 5 محاولات خاطئة يُقفل الاسترداد 15 دقيقة.</li>
        <li>• يجب أن يختلف عن أي رمز دخول لموظف.</li>
        <li>• كل استرداد يُسجَّل باسم منفّذه في سجل الفواتير وتقرير Z.</li>
      </ul>
    </div>
  )
}
