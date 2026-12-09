import { useMemo, useState } from 'react'
import { Download } from 'lucide-react'
import { supabase, fetchAll } from '../../lib/supabase'
import { useLoad, periodRange, PERIODS, ymd } from '../../lib/admin'
import { downloadCSV } from '../../lib/csv'
import { useSession } from '../../store/useSession'
import { useCatalog } from '../../store/useCatalog'
import { usePro } from '../../lib/plan'
import { dateTime, money } from '../../lib/format'
import { ExpenseForm, ExpensesList } from '../../components/ExpensesPanel'
import { Segmented, Select, Stat, Loading } from '../../components/admin/ui'

export default function Expenses() {
  const { employee, branch: myBranch } = useSession()
  const isGM = employee.role === 'general_manager'
  const cur = useCatalog((s) => s.settings.currency)
  const pro = usePro()
  const [period, setPeriod] = useState('month')
  const [from, setFrom] = useState(ymd(new Date()))
  const [to, setTo] = useState(ymd(new Date()))
  const [branchId, setBranchId] = useState(myBranch?.id || '')
  const [key, setKey] = useState(0)
  const [lo, hi] = periodRange(pro ? period : 'today', from, to)

  const branches = useLoad(async () => (isGM ? (await supabase.from('branches').select('id,name').order('name')).data : []))
  const rows = useLoad(async () => fetchAll(() => {
    let q = supabase.from('expenses').select('category,amount,created_at,note').gte('created_at', lo).lt('created_at', hi).order('created_at')
    if (branchId) q = q.eq('branch_id', branchId)
    return q
  }), [lo, hi, branchId, key])

  const byCat = useMemo(() => {
    const m = {}
    for (const r of rows.data || []) m[r.category] = (m[r.category] || 0) + Number(r.amount)
    return Object.entries(m).sort((a, b) => b[1] - a[1])
  }, [rows.data])
  const total = byCat.reduce((s, [, v]) => s + v, 0)

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {isGM && <Select className="sm:max-w-xs" value={branchId} onChange={setBranchId}><option value="">كل الفروع</option>{(branches.data || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select>}
      {branchId && <ExpenseForm branchId={branchId} onAdded={() => setKey((k) => k + 1)} />}

      {pro
        ? <Segmented value={period} onChange={setPeriod} options={PERIODS} />
        : <p className="rounded-xl bg-amber-pos/15 p-2 text-center text-xs font-bold text-[#8A5A00]">النسخة المجانية: مصاريف اليوم فقط — السجل الكامل في برو</p>}
      {pro && period === 'custom' && (
        <div className="grid grid-cols-2 gap-2">
          <input type="date" className="field" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
          <input type="date" className="field" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
        </div>
      )}

      <Stat label="إجمالي المصاريف في الفترة" value={money(total, cur)} tone="text-danger" />
      {rows.loading && !rows.data && <Loading />}
      {byCat.length > 0 && (
        <section className="space-y-1.5 rounded-2xl border border-line bg-white p-3">
          {byCat.map(([c, v]) => (
            <div key={c} className="flex items-center gap-2 text-sm">
              <span className="w-20 shrink-0 text-ink-soft">{c}</span>
              <span className="h-3 flex-1 overflow-hidden rounded bg-paper"><span className="block h-full rounded bg-danger/70" style={{ width: `${Math.max(3, (v / byCat[0][1]) * 100)}%` }} /></span>
              <b className="w-24 shrink-0 text-end">{money(v, cur)}</b>
            </div>
          ))}
        </section>
      )}
      {pro && (rows.data?.length > 0) && (
        <button className="btn-ghost w-full" onClick={() => downloadCSV('expenses.csv', ['التاريخ', 'الفئة', 'المبلغ', 'ملاحظة'], rows.data.map((r) => [dateTime(r.created_at), r.category, r.amount, r.note || '']))}><Download size={18} /> تصدير CSV</button>
      )}
      <ExpensesList branchId={branchId} from={lo} to={hi} reloadKey={key} />
    </div>
  )
}
