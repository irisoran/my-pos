import { useState } from 'react'
import { Download } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useLoad, must, periodRange, PERIODS, ymd } from '../../lib/admin'
import { downloadCSV } from '../../lib/csv'
import { useSession } from '../../store/useSession'
import { useCatalog } from '../../store/useCatalog'
import { dateTime, money, num } from '../../lib/format'
import ShiftPanel from '../../components/ShiftPanel'
import { usePro } from '../../lib/plan'
import { Segmented, Select, Loading, ErrorBox, Empty, Badge, Th, Td } from '../../components/admin/ui'

export default function CashShifts() {
  const { employee, branch: myBranch } = useSession()
  const isGM = employee.role === 'general_manager'
  const cur = useCatalog((s) => s.settings.currency)
  const [period, setPeriod] = useState('month')
  const [from, setFrom] = useState(ymd(new Date()))
  const [to, setTo] = useState(ymd(new Date()))
  const [branchId, setBranchId] = useState(myBranch?.id || '')
  const pro = usePro()
  const [lo, hi] = periodRange(period, from, to)

  const meta = useLoad(async () => {
    const [branches, employees] = await Promise.all([
      supabase.from('branches').select('id,name').order('name').then(must),
      supabase.from('employees').select('id,full_name').then(must),
    ])
    return { branches, emp: Object.fromEntries(employees.map((e) => [e.id, e.full_name])), br: Object.fromEntries(branches.map((b) => [b.id, b.name])) }
  })
  const list = useLoad(async () => {
    let q = supabase.from('cash_shifts').select('*').gte('opened_at', lo).lt('opened_at', hi).order('opened_at', { ascending: false }).limit(200)
    if (branchId) q = q.eq('branch_id', branchId)
    return must(await q)
  }, [lo, hi, branchId])

  const m = meta.data
  if (!pro) {
    return (
      <div className="mx-auto max-w-2xl space-y-3">
        <section className="rounded-2xl border border-line bg-white p-4"><h2 className="mb-3 font-bold">وردية هذا الفرع</h2><ShiftPanel branchId={myBranch?.id} /></section>
        <p className="rounded-2xl bg-amber-pos/15 p-4 text-center text-sm font-medium text-[#8A5A00]">سجل الورديات الكامل وتصدير CSV متاحان في برو.</p>
      </div>
    )
  }
  const diffTone = (d) => (d == null ? '' : d < 0 ? 'text-danger' : d > 0 ? 'text-[#8A5A00]' : 'text-brand')

  return (
    <div className="mx-auto max-w-4xl">
      {isGM
        ? <Select className="mb-3 sm:max-w-xs" value={branchId} onChange={setBranchId}><option value="">كل الفروع</option>{m?.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select>
        : <p className="mb-3 rounded-xl bg-white px-4 py-3 font-bold">{m?.br[branchId] || myBranch?.name}</p>}

      {branchId && (
        <section className="mb-4 rounded-2xl border border-line bg-white p-4">
          <h2 className="mb-3 font-bold">وردية هذا الفرع</h2>
          <ShiftPanel branchId={branchId} onChanged={list.reload} />
        </section>
      )}

      <Segmented className="mb-2" value={period} onChange={setPeriod} options={PERIODS} />
      {period === 'custom' && (
        <div className="mb-2 grid grid-cols-2 gap-2">
          <input type="date" className="field" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
          <input type="date" className="field" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
        </div>
      )}

      {list.loading && !list.data && <Loading />}
      {list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {list.data && (
        <>
          <button className="btn-ghost mb-3 w-full" disabled={!list.data.length} onClick={() => downloadCSV('z-reports.csv',
            ['الفرع', 'الفتح', 'الإغلاق', 'الكاشير', 'الافتتاح', 'نقدي', 'بطاقات/تحويل', 'آجل', 'مرتجعات', 'مصاريف', 'المتوقع', 'المعدود', 'الفرق'],
            list.data.map((s) => [m?.br[s.branch_id], dateTime(s.opened_at), s.closed_at ? dateTime(s.closed_at) : '', m?.emp[s.opened_by] || '', s.opening_cash, s.cash_sales, s.card_sales, s.credit_sales, s.refunds_total, s.expenses_total, s.expected_cash ?? '', s.counted_cash ?? '', s.difference ?? '']))}>
            <Download size={18} /> تصدير CSV
          </button>
          <div className="overflow-x-auto rounded-2xl border border-line bg-white">
            <table className="w-full text-sm">
              <thead className="bg-paper"><tr><Th>الفرع</Th><Th>الفتح</Th><Th>الكاشير</Th><Th end>المتوقع</Th><Th end>المعدود</Th><Th end>الفرق</Th></tr></thead>
              <tbody className="divide-y divide-line">
                {list.data.map((s) => (
                  <tr key={s.id}>
                    <Td>{m?.br[s.branch_id]}</Td>
                    <Td>{dateTime(s.opened_at)} {s.status === 'open' && <Badge tone="bg-brand-soft text-brand-dark">مفتوح</Badge>}</Td>
                    <Td>{m?.emp[s.opened_by] || '—'}</Td>
                    <Td end>{s.expected_cash == null ? '—' : num(s.expected_cash)}</Td>
                    <Td end>{s.counted_cash == null ? '—' : num(s.counted_cash)}</Td>
                    <Td end bold tone={diffTone(s.difference)}>{s.difference == null ? '—' : num(s.difference)}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
            {list.data.length === 0 && <Empty>لا توجد ورديات في هذه الفترة</Empty>}
          </div>
          <p className="mt-2 text-xs text-ink-mute">الفرق السالب = عجز في الدرج، والموجب = زيادة. المبالغ بعملة {cur}.</p>
        </>
      )}
    </div>
  )
}
