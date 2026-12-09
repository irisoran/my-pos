import { useState } from 'react'
import { Landmark, Lock, Unlock, CheckCircle2, Calculator, CloudOff } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useLoad, run, must } from '../lib/admin'
import { ensureSynced } from '../lib/sync'
import { useSync } from '../store/useSync'
import { useShift } from '../store/useShift'
import { usePro } from '../lib/plan'
import { useSession } from '../store/useSession'
import { useCatalog } from '../store/useCatalog'
import { toast } from '../store/useToast'
import { dateTime, money } from '../lib/format'
import CashCounter from './CashCounter'
import { Field, Loading, ErrorBox, Stat } from './admin/ui'

const numOnly = (v) => v.replace(/[^\d.]/g, '')

/** فتح/إغلاق الصندوق (Z-Report) لفرع واحد. يُستعمل في الكاشير ولوحة الإدارة. */
export default function ShiftPanel({ branchId, onChanged }) {
  const cur = useCatalog((s) => s.settings.currency)
  const employee = useSession((s) => s.employee)
  const st = useShift()
  const pro = usePro()
  const { data: shift, loading, error, reload } = useLoad(async () => {
    if (!branchId) return null
    return must(await supabase.from('cash_shifts').select('*').eq('branch_id', branchId).eq('status', 'open').maybeSingle())
  }, [branchId])
  const [opening, setOpening] = useState('')
  const [counted, setCounted] = useState('')
  const [useCounter, setUseCounter] = useState(false)
  const [note, setNote] = useState('')
  const [preview, setPreview] = useState(null)
  const [report, setReport] = useState(null)
  const [busy, setBusy] = useState(false)

  const changed = () => { reload(); onChanged?.() }
  const localOpen = st.branchId === branchId && st.status === 'open' && st.shift?.local

  const open = async () => {
    setBusy(true)
    const ok = await run(() => useShift.getState().open(branchId, Number(opening) || 0, employee.id), 'تم فتح الصندوق')
    setBusy(false)
    if (ok) { setOpening(''); setReport(null); changed() }
  }

  // الخطوة 1: إجبار المزامنة ثم حساب المتوقع
  const startClose = async () => {
    setBusy(true)
    try {
      await ensureSynced()
      await useSync.getState().refreshPending()
      // الحساب كله في الخادم: افتتاح + نقد + دفعات − مرتجعات نقدية − مصاريف الصندوق
      setPreview(must(await supabase.rpc('shift_preview', { p_shift: shift.id })))
    } catch (e) {
      toast(e.message || 'تعذّر تجهيز الإغلاق', 'error')
    } finally { setBusy(false) }
  }

  // الخطوة 2: الإغلاق الفعلي (المبلغ المعدود إلزامي)
  const close = async () => {
    setBusy(true)
    const ok = await run(async () => {
      must(await supabase.rpc('close_shift', { p_shift: shift.id, p_counted: Number(counted), p_note: note || null }))
      setReport(must(await supabase.from('cash_shifts').select('*').eq('id', shift.id).single()))
      await useShift.getState().markClosed(branchId)
    }, 'تم إغلاق الصندوق')
    setBusy(false)
    if (ok) { setPreview(null); setCounted(''); setUseCounter(false); setNote(''); changed() }
  }

  if (localOpen && !shift && !report) {
    return (
      <div className="space-y-2 pb-2">
        <p className="flex items-center gap-2 font-bold text-brand"><Landmark size={18} /> الصندوق مفتوح (محليًا)</p>
        <p className="flex items-start gap-2 rounded-xl bg-amber-pos/15 p-3 text-sm font-medium text-[#8A5A00]"><CloudOff size={18} className="mt-0.5 shrink-0" /> فُتح بدون إنترنت برصيد {money(st.shift.opening_cash, cur)} وينتظر الرفع. يلزم اتصال لإغلاقه.</p>
      </div>
    )
  }
  if (loading && shift === null && !report) return <Loading />
  if (error) return <ErrorBox message={error} onRetry={reload} />

  if (report) {
    const d = Number(report.difference)
    return (
      <div className="space-y-3 pb-2">
        <p className="flex items-center gap-2 text-lg font-bold text-brand"><CheckCircle2 /> تقرير الإغلاق (Z)</p>
        <div className="grid grid-cols-2 gap-2">
          {pro && <>
            <Stat label="رصيد الافتتاح" value={money(report.opening_cash, cur)} />
            <Stat label="مبيعات نقدية" value={money(report.cash_sales, cur)} />
            <Stat label="مرتجعات نقدية" value={money(report.refunds_total, cur)} />
            <Stat label="مصاريف الصندوق" value={money(report.expenses_total, cur)} />
            <Stat label="مبيعات بطاقات/تحويل" value={money(report.card_sales, cur)} />
            <Stat label="مبيعات آجلة" value={money(report.credit_sales, cur)} />
          </>}
          <Stat label="النقد المتوقع" value={money(report.expected_cash, cur)} />
          <Stat label="النقد المعدود" value={money(report.counted_cash, cur)} />
        </div>
        <div className={`rounded-2xl p-4 text-center text-lg font-bold ${d === 0 ? 'bg-brand-soft text-brand-dark' : d < 0 ? 'bg-danger/10 text-danger' : 'bg-amber-pos/20 text-[#8A5A00]'}`}>
          {d === 0 ? 'الصندوق مطابق ✓' : d < 0 ? `عجز: ${money(-d, cur)}` : `زيادة: ${money(d, cur)}`}
        </div>
        {pro && report.returns_log?.length > 0 && (
          <div className="rounded-xl bg-paper p-3 text-xs">
            <p className="mb-1 font-bold">المرتجعات ومن نفّذها</p>
            {report.returns_log.map((r, i) => <p key={i} className="flex justify-between"><span>#{r.invoice} · {r.by || '—'}{r.manager ? ' (مدير)' : ' (برمز الاسترداد)'}</span><span>{money(r.amount, cur)}</span></p>)}
          </div>
        )}
        {!pro && <p className="text-center text-xs text-ink-mute">تقرير Z مبسّط في النسخة المجانية — التفاصيل الكاملة في برو.</p>}
        <button className="btn-ghost w-full" onClick={() => setReport(null)}>تم</button>
      </div>
    )
  }

  if (!shift) {
    return (
      <div className="space-y-3 pb-2">
        <p className="flex items-center gap-2 font-bold"><Lock size={18} /> الصندوق مغلق</p>
        <Field label={`رصيد الافتتاح في الدرج (${cur})`}>
          <input className="field text-center text-xl font-bold" inputMode="decimal" placeholder="0" value={opening} onChange={(e) => setOpening(numOnly(e.target.value))} />
        </Field>
        <button className="btn-primary w-full" disabled={busy || opening === ''} onClick={open}><Unlock size={18} /> {busy ? '…' : 'فتح الصندوق'}</button>
      </div>
    )
  }

  const diff = preview ? (Number(counted) || 0) - preview.expected : 0
  return (
    <div className="space-y-3 pb-2">
      <p className="flex items-center gap-2 font-bold text-brand"><Landmark size={18} /> الصندوق مفتوح منذ {dateTime(shift.opened_at)}</p>
      {!preview ? (
        <>
          <p className="text-sm text-ink-soft">رصيد الافتتاح: {money(shift.opening_cash, cur)}. عند الإغلاق تُرفع كل الفواتير المحلية أولًا ثم يُحسب النقد المتوقع، ويجب عدّ النقود فعليًا وإدخال المبلغ.</p>
          <button className="btn-primary w-full" disabled={busy} onClick={startClose}>{busy ? 'جارٍ المزامنة…' : 'إغلاق الصندوق'}</button>
        </>
      ) : (
        <>
          <div className="space-y-1 rounded-2xl bg-paper p-3 text-sm">
            {pro && <>
              <Row l="رصيد الافتتاح" v={money(preview.opening, cur)} />
              <Row l="+ مبيعات نقدية" v={money(preview.cash, cur)} />
              <Row l="+ دفعات مقدّمة على الآجل" v={money(preview.down, cur)} />
              <Row l="+ تسديد ديون نقدًا" v={money(preview.debts, cur)} />
              <Row l="− مرتجعات نقدية" v={money(preview.refunds, cur)} />
              <Row l="− مصاريف من الصندوق" v={money(preview.expenses, cur)} />
              <Row l="مبيعات بطاقات/تحويل (خارج الدرج)" v={money(preview.card, cur)} mute />
              <Row l="مبيعات آجلة" v={money(preview.credit, cur)} mute />
              {preview.returns?.length > 0 && (
                <div className="mt-1 rounded-lg bg-white p-2 text-xs">
                  <p className="mb-1 font-bold">المرتجعات ومن نفّذها</p>
                  {preview.returns.map((r, i) => <p key={i} className="flex justify-between"><span>#{r.invoice} · {r.by || '—'}{r.manager ? ' (مدير)' : ' (برمز الاسترداد)'}</span><span>{money(r.amount, cur)}</span></p>)}
                </div>
              )}
            </>}
            <div className="flex justify-between border-t border-line pt-2 text-base font-bold"><span>النقد المتوقع في الدرج</span><span>{money(preview.expected, cur)}</span></div>
          </div>
          <button className="btn-ghost w-full py-2" onClick={() => setUseCounter(!useCounter)}><Calculator size={18} /> {useCounter ? 'إدخال المبلغ يدويًا' : 'عدّ بالفئات'}</button>
          {useCounter
            ? <CashCounter onTotal={(t) => setCounted(String(t))} />
            : (
              <Field label="المبلغ المعدود فعليًا في الدرج">
                <input autoFocus className="field text-center text-2xl font-bold" inputMode="decimal" value={counted} onChange={(e) => setCounted(numOnly(e.target.value))} />
              </Field>
            )}
          {counted !== '' && <p className={`text-center text-lg font-bold ${diff === 0 ? 'text-brand' : diff < 0 ? 'text-danger' : 'text-[#8A5A00]'}`}>{diff === 0 ? 'مطابق ✓' : diff < 0 ? `عجز ${money(-diff, cur)}` : `زيادة ${money(diff, cur)}`}</p>}
          <input className="field" placeholder="ملاحظة (اختياري)" value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="flex gap-2">
            <button className="btn-ghost flex-1" onClick={() => setPreview(null)}>رجوع</button>
            <button className="btn-danger flex-[2]" disabled={busy || counted === ''} onClick={close}>{busy ? '…' : 'تأكيد الإغلاق'}</button>
          </div>
        </>
      )}
    </div>
  )
}

const Row = ({ l, v, mute }) => <div className={`flex justify-between ${mute ? 'text-ink-mute' : ''}`}><span>{l}</span><span>{v}</span></div>
