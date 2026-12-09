import { useMemo, useState } from 'react'
import { Search, MessageCircle, FileText } from 'lucide-react'
import { supabase, fetchAll } from '../../lib/supabase'
import { useLoad, run, must } from '../../lib/admin'
import { useSession } from '../../store/useSession'
import { useCatalog } from '../../store/useCatalog'
import { usePro } from '../../lib/plan'
import { FREE_LIMITS } from '../../lib/config'
import { DEBT_METHODS } from '../../lib/payments'
import { debtText, debtStatementText, openWhatsApp } from '../../lib/whatsapp'
import { toast } from '../../store/useToast'
import { dateTime, money } from '../../lib/format'
import UpgradeModal from '../../components/UpgradeModal'
import Modal from '../../components/Modal'
import { Field, Segmented, Stat, Loading, ErrorBox, Empty, Badge } from '../../components/admin/ui'

/** دفتر الكريدي: رصيد كل زبون، تسديد جزئي أو كلي، كشف حساب وتذكير عبر واتساب */
export default function Debts() {
  const cur = useCatalog((s) => s.settings.currency)
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(null)
  const { data, loading, error, reload } = useLoad(() =>
    fetchAll(() => supabase.from('customers').select('id,name,phone,balance,loyalty_points').gt('balance', 0).order('balance', { ascending: false })))

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return (data || []).filter((c) => !s || c.name.toLowerCase().includes(s) || (c.phone || '').includes(s))
  }, [data, q])
  const total = (data || []).reduce((a, c) => a + Number(c.balance), 0)

  if (loading && !data) return <Loading />
  if (error) return <ErrorBox message={error} onRetry={reload} />
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-3 grid grid-cols-2 gap-2"><Stat label="إجمالي الديون" value={money(total, cur)} tone="text-danger" /><Stat label="عدد المدينين" value={String(data.length)} /></div>
      <div className="relative mb-3">
        <Search size={18} className="absolute start-3 top-1/2 -translate-y-1/2 text-ink-mute" />
        <input className="field ps-10" placeholder="بحث بالاسم أو الهاتف" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
        {list.map((c) => (
          <li key={c.id}>
            <button onClick={() => setSel(c)} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-start active:bg-paper">
              <span><span className="block font-bold">{c.name}</span><span dir="ltr" className="block text-start text-sm text-ink-soft">{c.phone || 'بدون هاتف'}</span></span>
              <Badge tone="bg-danger/10 text-danger">{money(c.balance, cur)}</Badge>
            </button>
          </li>
        ))}
        {list.length === 0 && <li><Empty>{data.length ? 'لا نتائج' : 'لا توجد ديون 🎉'}</Empty></li>}
      </ul>
      {sel && <DebtModal customer={sel} cur={cur} onClose={() => setSel(null)} onDone={() => { setSel(null); reload() }} />}
    </div>
  )
}

function DebtModal({ customer, cur, onClose, onDone }) {
  const { branch } = useSession()
  const store = useCatalog((s) => s.settings.store_name)
  const pro = usePro()
  const [amount, setAmount] = useState(String(customer.balance))
  const [method, setMethod] = useState('cash')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [upgrade, setUpgrade] = useState(false)
  const amt = Number(amount) || 0

  // كشف الحساب: ديون الفواتير الآجلة − الدفعات − المرتجعات
  const ledger = useLoad(async () => {
    const sales = must(await supabase.from('sales').select('id,invoice_no,created_at,total,amount_paid').eq('customer_id', customer.id).eq('payment_method', 'credit').order('created_at', { ascending: false }).limit(100))
    const pays = must(await supabase.from('customer_payments').select('id,amount,created_at').eq('customer_id', customer.id).order('created_at', { ascending: false }).limit(100))
    const rets = sales.length ? must(await supabase.from('sale_returns').select('id,sale_id,total_refund,cash_out,created_at').in('sale_id', sales.map((s) => s.id))) : []
    const no = Object.fromEntries(sales.map((s) => [s.id, s.invoice_no]))
    return [
      ...sales.map((s) => ({ key: s.id, date: s.created_at, label: `فاتورة آجلة #${s.invoice_no}`, amount: Number(s.total) - Number(s.amount_paid) })).filter((e) => e.amount > 0),
      ...pays.map((p) => ({ key: p.id, date: p.created_at, label: 'دفعة', amount: -Number(p.amount) })),
      ...rets.map((r) => ({ key: r.id, date: r.created_at, label: `مرتجع #${no[r.sale_id]}`, amount: -(Number(r.total_refund) - Number(r.cash_out)) })).filter((e) => e.amount < 0),
    ].sort((a, b) => new Date(b.date) - new Date(a.date))
  }, [customer.id])
  const entries = pro ? ledger.data || [] : (ledger.data || []).slice(0, FREE_LIMITS.ledgerEntries)

  const pay = async () => {
    setBusy(true)
    const ok = await run(async () => must(await supabase.rpc('record_customer_payment', { p_customer: customer.id, p_branch: branch.id, p_amount: amt, p_method: method, p_note: note || null })), 'تم تسجيل الدفعة')
    setBusy(false)
    if (ok) onDone()
  }
  const send = (text) => { if (!openWhatsApp(customer.phone, text)) toast('لا يوجد رقم هاتف صالح لهذا الزبون', 'error') }
  const remind = () => send(debtText({ store, name: customer.name, balance: customer.balance, currency: cur }))
  const statement = () => send(debtStatementText({ store, name: customer.name, balance: customer.balance, entries: entries.slice(0, 8), currency: cur }))

  return (
    <Modal title={customer.name} onClose={onClose}
      footer={<div className="flex gap-2 pb-2"><button className="btn-primary flex-1" disabled={busy || amt <= 0 || amt > Number(customer.balance)} onClick={pay}>{busy ? '…' : 'تسجيل الدفعة'}</button></div>}>
      <div className="space-y-3 pb-3">
        <p className="rounded-xl bg-danger/10 p-3 text-center font-bold text-danger">الدين الحالي: {money(customer.balance, cur)}</p>
        <Field label="مبلغ الدفعة (جزئي أو كلي)">
          <div className="flex gap-2">
            <input autoFocus className="field text-center text-xl font-bold" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
            <button className="btn-ghost px-3" onClick={() => setAmount(String(customer.balance))}>الكل</button>
          </div>
        </Field>
        {amt > Number(customer.balance) && <p className="text-sm font-medium text-danger">المبلغ أكبر من الدين</p>}
        <Field label="طريقة الدفع"><Segmented value={method} onChange={setMethod} options={DEBT_METHODS} /></Field>
        <input className="field" placeholder="ملاحظة (اختياري)" value={note} onChange={(e) => setNote(e.target.value)} />
        <div className="grid grid-cols-2 gap-2">
          <button className="btn w-full bg-[#25D366] py-2 text-white" onClick={remind}><MessageCircle size={16} /> تذكير بالدين</button>
          <button className="btn-ghost py-2" onClick={statement}><FileText size={16} /> كشف الحساب</button>
        </div>
        <div>
          <p className="mb-1 text-sm font-bold text-ink-soft">كشف الحساب</p>
          <ul className="divide-y divide-line rounded-xl border border-line text-sm">
            {entries.map((e) => (
              <li key={e.key} className="flex justify-between px-3 py-2"><span>{dateTime(e.date).split(' ')[0]} · {e.label}</span><b className={e.amount > 0 ? 'text-danger' : 'text-brand'}>{e.amount > 0 ? '+' : '−'}{money(Math.abs(e.amount), cur)}</b></li>
            ))}
            {ledger.data && entries.length === 0 && <li className="px-3 py-3 text-center text-ink-mute">لا توجد حركات</li>}
          </ul>
          {!pro && (ledger.data?.length || 0) > entries.length && (
            <button className="mt-2 w-full text-center text-xs font-bold text-[#8A5A00] underline" onClick={() => setUpgrade(true)}>النسخة المجانية تعرض آخر {FREE_LIMITS.ledgerEntries} حركات — الكشف الكامل في برو</button>
          )}
        </div>
      </div>
      {upgrade && <UpgradeModal reason="كشف حساب الزبون الكامل متاح في برو." onClose={() => setUpgrade(false)} />}
    </Modal>
  )
}
