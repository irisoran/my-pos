import { useState } from 'react'
import { Trash2, Plus } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useLoad, run, must } from '../lib/admin'
import { useSession } from '../store/useSession'
import { useCatalog } from '../store/useCatalog'
import { dateTime, money } from '../lib/format'
import { Field, Loading, ErrorBox, Empty, Badge } from './admin/ui'

export const EXPENSE_CATS = ['كهرباء', 'ماء', 'إيجار', 'أجور', 'نقل', 'نظافة', 'مستلزمات', 'أخرى']

/** نموذج تسجيل مصروف: يُخصم تلقائيًا من الصندوق (Z) ومن صافي الربح */
export function ExpenseForm({ branchId, onAdded }) {
  const [amount, setAmount] = useState('')
  const [category, setCategory] = useState('مستلزمات')
  const [note, setNote] = useState('')
  const [drawer, setDrawer] = useState(true)
  const [busy, setBusy] = useState(false)

  const add = async () => {
    setBusy(true)
    const ok = await run(async () => must(await supabase.rpc('add_expense', { p_branch: branchId, p_amount: Number(amount), p_category: category, p_note: note || null, p_from_drawer: drawer })), 'سُجّل المصروف')
    setBusy(false)
    if (ok) { setAmount(''); setNote(''); onAdded?.() }
  }

  return (
    <section className="space-y-3 rounded-2xl border border-line bg-white p-4">
      <input className="field text-center text-3xl font-bold" inputMode="decimal" placeholder="0 دج" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
      <div className="flex flex-wrap gap-1.5">
        {EXPENSE_CATS.map((c) => (
          <button key={c} onClick={() => setCategory(c)} className={`rounded-full border px-3 py-1.5 text-sm font-bold ${category === c ? 'border-transparent bg-brand text-white' : 'border-line bg-white text-ink-soft'}`}>{c}</button>
        ))}
      </div>
      <input className="field" placeholder="ملاحظة (اختياري)" value={note} onChange={(e) => setNote(e.target.value)} />
      <label className="flex items-center justify-between rounded-xl border border-line px-3 py-2.5">
        <span><span className="block font-medium">يُدفع من الصندوق</span><span className="block text-xs text-ink-mute">يُخصم من النقد المتوقع في Z</span></span>
        <input type="checkbox" className="h-5 w-5 accent-[#0F6B4F]" checked={drawer} onChange={(e) => setDrawer(e.target.checked)} />
      </label>
      <button className="btn-primary w-full" disabled={busy || !(Number(amount) > 0)} onClick={add}><Plus size={18} /> {busy ? '…' : 'تسجيل المصروف'}</button>
    </section>
  )
}

/** قائمة مصاريف فترة محددة (مع حذف للمديرين) */
export function ExpensesList({ branchId, from, to, reloadKey }) {
  const employee = useSession((s) => s.employee)
  const cur = useCatalog((s) => s.settings.currency)
  const canDelete = employee.role !== 'cashier'
  const { data, loading, error, reload } = useLoad(async () => {
    let q = supabase.from('expenses').select('id,category,amount,note,from_drawer,created_at,employees(full_name)')
      .gte('created_at', from).lt('created_at', to).order('created_at', { ascending: false }).limit(300)
    if (branchId) q = q.eq('branch_id', branchId)
    return must(await q)
  }, [branchId, from, to, reloadKey])

  const del = async (id) => { if (await run(async () => must(await supabase.rpc('delete_expense', { p_id: id })), 'حُذف المصروف')) reload() }
  if (loading && !data) return <Loading />
  if (error) return <ErrorBox message={error} onRetry={reload} />
  const total = data.reduce((s, x) => s + Number(x.amount), 0)

  return (
    <div>
      <p className="mb-2 text-sm font-bold text-ink-soft">إجمالي المصاريف: <span className="text-danger">{money(total, cur)}</span></p>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
        {data.map((x) => (
          <li key={x.id} className="flex items-center gap-2 px-3 py-2.5">
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 font-bold">{x.category}{!x.from_drawer && <Badge>خارج الصندوق</Badge>}</span>
              <span className="block truncate text-xs text-ink-soft">{dateTime(x.created_at)} · {x.employees?.full_name || '—'}{x.note ? ` · ${x.note}` : ''}</span>
            </span>
            <b className="text-danger">{money(x.amount, cur)}</b>
            {canDelete && <button className="p-1.5 text-ink-mute" onClick={() => del(x.id)} aria-label="حذف"><Trash2 size={16} /></button>}
          </li>
        ))}
        {data.length === 0 && <li><Empty>لا توجد مصاريف</Empty></li>}
      </ul>
    </div>
  )
}

/** نافذة الكاشير: تسجيل مصروف + مصاريف اليوم */
export default function ExpensesPanel({ branchId }) {
  const [key, setKey] = useState(0)
  const start = new Date(); start.setHours(0, 0, 0, 0)
  const end = new Date(+start + 864e5)
  return (
    <div className="space-y-4 pb-3">
      <ExpenseForm branchId={branchId} onAdded={() => setKey((k) => k + 1)} />
      <Field label="مصاريف اليوم"><ExpensesList branchId={branchId} from={start.toISOString()} to={end.toISOString()} reloadKey={key} /></Field>
    </div>
  )
}
