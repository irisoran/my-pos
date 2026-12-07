import { useState } from 'react'
import { Landmark, Lock, Unlock, CheckCircle2 } from 'lucide-react'
import { supabase, fetchAll } from '../lib/supabase'
import { useLoad, run, must } from '../lib/admin'
import { ensureSynced } from '../lib/sync'
import { useSync } from '../store/useSync'
import { useCatalog } from '../store/useCatalog'
import { toast } from '../store/useToast'
import { dateTime, money } from '../lib/format'
import { isCashless } from '../lib/payments'
import { Field, Loading, ErrorBox, Stat } from './admin/ui'

const numOnly = (v) => v.replace(/[^\d.]/g, '')

/** فتح/إغلاق الصندوق (Z-Report) لفرع واحد. يُستعمل في الكاشير ولوحة الإدارة. */
export default function ShiftPanel({ branchId, onChanged }) {
  const cur = useCatalog((s) => s.settings.currency)
  const { data: shift, loading, error, reload } = useLoad(async () => {
    if (!branchId) return null
    return must(await supabase.from('cash_shifts').select('*').eq('branch_id', branchId).eq('status', 'open').maybeSingle())
  }, [branchId])
  const [opening, setOpening] = useState('')
  const [counted, setCounted] = useState('')
  const [note, setNote] = useState('')
  const [preview, setPreview] = useState(null)
  const [report, setReport] = useState(null)
  const [busy, setBusy] = useState(false)

  const changed = () => { reload(); onChanged?.() }

  const open = async () => {
    setBusy(true)
    const ok = await run(async () => must(await supabase.rpc('open_shift', { p_branch: branchId, p_opening: Number(opening) || 0 })), 'تم فتح الصندوق')
    setBusy(false)
    if (ok) { setOpening(''); setReport(null); changed() }
  }

  // الخطوة 1: إجبار المزامنة ثم حساب المتوقع
  const startClose = async () => {
    setBusy(true)
    try {
      await ensureSynced()
      await useSync.getState().refreshPending()
      const [sales, pays] = await Promise.all([
        fetchAll(() => supabase.from('sales').select('payment_method,total,amount_paid').eq('branch_id', branchId).eq('status', 'completed').gte('created_at', shift.opened_at)),
        fetchAll(() => supabase.from('customer_payments').select('amount').eq('branch_id', branchId).eq('method', 'cash').gte('created_at', shift.opened_at)),
      ])
      const sum = (rows, f) => rows.reduce((a, r) => a + Number(f(r)), 0)
      const cash = sum(sales.filter((s) => s.payment_method === 'cash'), (s) => s.total)
      const cashless = sum(sales.filter((s) => isCashless(s.payment_method)), (s) => s.total)
      const credit = sum(sales.filter((s) => s.payment_method === 'credit'), (s) => s.total)
      const down = sum(sales.filter((s) => s.payment_method === 'credit'), (s) => s.amount_paid)
      const debts = sum(pays, (p) => p.amount)
      setPreview({ cash, cashless, credit, down, debts, expected: Number(shift.opening_cash) + cash + down + debts })
    } catch (e) {
      toast(e.message || 'تعذّر تجهيز الإغلاق', 'error')
    } finally { setBusy(false) }
  }

  // الخطوة 2: الإغلاق الفعلي
  const close = async () => {
    setBusy(true)
    const ok = await run(async () => {
      must(await supabase.rpc('close_shift', { p_shift: shift.id, p_counted: Number(counted) || 0, p_note: note || null }))
      setReport(must(await supabase.from('cash_shifts').select('*').eq('id', shift.id).single()))
    }, 'تم إغلاق الصندوق')
    setBusy(false)
    if (ok) { setPreview(null); setCounted(''); setNote(''); changed() }
  }

  if (loading && shift === null && !report) return <Loading />
  if (error) return <ErrorBox message={error} onRetry={reload} />

  if (report) {
    const d = Number(report.difference)
    return (
      <div className="space-y-3 pb-2">
        <p className="flex items-center gap-2 text-lg font-bold text-brand"><CheckCircle2 /> تقرير الإغلاق (Z)</p>
        <div className="grid grid-cols-2 gap-2">
          <Stat label="رصيد الافتتاح" value={money(report.opening_cash, cur)} />
          <Stat label="مبيعات نقدية" value={money(report.cash_sales, cur)} />
          <Stat label="مبيعات بطاقات/تحويل" value={money(report.card_sales, cur)} />
          <Stat label="مبيعات آجلة" value={money(report.credit_sales, cur)} />
          <Stat label="النقد المتوقع" value={money(report.expected_cash, cur)} />
          <Stat label="النقد المعدود" value={money(report.counted_cash, cur)} />
        </div>
        <div className={`rounded-2xl p-4 text-center text-lg font-bold ${d === 0 ? 'bg-brand-soft text-brand-dark' : d < 0 ? 'bg-danger/10 text-danger' : 'bg-amber-pos/20 text-[#8A5A00]'}`}>
          {d === 0 ? 'الصندوق مطابق ✓' : d < 0 ? `عجز: ${money(-d, cur)}` : `زيادة: ${money(d, cur)}`}
        </div>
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
        <button className="btn-primary w-full" disabled={busy} onClick={open}><Unlock size={18} /> {busy ? '…' : 'فتح الصندوق'}</button>
      </div>
    )
  }

  const diff = preview ? (Number(counted) || 0) - preview.expected : 0
  return (
    <div className="space-y-3 pb-2">
      <p className="flex items-center gap-2 font-bold text-brand"><Landmark size={18} /> الصندوق مفتوح منذ {dateTime(shift.opened_at)}</p>
      {!preview ? (
        <>
          <p className="text-sm text-ink-soft">رصيد الافتتاح: {money(shift.opening_cash, cur)}. عند الإغلاق تُرفع كل الفواتير المحلية أولًا ثم يُحسب النقد المتوقع.</p>
          <button className="btn-primary w-full" disabled={busy} onClick={startClose}>{busy ? 'جارٍ المزامنة…' : 'إغلاق الصندوق'}</button>
        </>
      ) : (
        <>
          <div className="space-y-1 rounded-2xl bg-paper p-3 text-sm">
            <Row l="رصيد الافتتاح" v={money(shift.opening_cash, cur)} />
            <Row l="+ مبيعات نقدية" v={money(preview.cash, cur)} />
            <Row l="+ دفعات مقدّمة على الآجل" v={money(preview.down, cur)} />
            <Row l="+ تسديد ديون نقدًا" v={money(preview.debts, cur)} />
            <Row l="مبيعات بطاقات/تحويل (خارج الدرج)" v={money(preview.cashless, cur)} mute />
            <Row l="مبيعات آجلة" v={money(preview.credit, cur)} mute />
            <div className="flex justify-between border-t border-line pt-2 text-base font-bold"><span>النقد المتوقع في الدرج</span><span>{money(preview.expected, cur)}</span></div>
          </div>
          <Field label="المبلغ المعدود فعليًا في الدرج">
            <input autoFocus className="field text-center text-2xl font-bold" inputMode="decimal" value={counted} onChange={(e) => setCounted(numOnly(e.target.value))} />
          </Field>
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
