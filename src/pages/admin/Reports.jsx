import { useMemo, useState } from 'react'
import { Download } from 'lucide-react'
import { supabase, fetchAll } from '../../lib/supabase'
import { useLoad, must, periodRange, PERIODS, ymd, PAY_LABELS } from '../../lib/admin'
import { downloadCSV } from '../../lib/csv'
import { dateTime, money, num } from '../../lib/format'
import { useSession } from '../../store/useSession'
import { useCatalog } from '../../store/useCatalog'
import { usePro } from '../../lib/plan'
import InvoiceDetail from '../../components/InvoiceDetail'
import { receiptFromSale } from '../../lib/receipts'
import { Segmented, Stat, Loading, ErrorBox, Empty, Select, Badge, Th, Td } from '../../components/admin/ui'

const GROUPS = [['day', 'اليوم'], ['branch', 'الفرع'], ['employee', 'الموظف'], ['payment', 'الدفع'], ['product', 'المنتج']]

export default function Reports() {
  const { employee } = useSession()
  const isGM = employee.role === 'general_manager'
  const currency = useCatalog((s) => s.settings.currency)
  const [view, setView] = useState('summary')
  const [period, setPeriod] = useState('today')
  const [from, setFrom] = useState(ymd(new Date()))
  const [to, setTo] = useState(ymd(new Date()))
  const [branch, setBranch] = useState(isGM ? '' : employee.branch_id)
  const [emp, setEmp] = useState('')
  const [group, setGroup] = useState('day')
  const pro = usePro()
  const [lo, hi] = periodRange(pro ? period : 'today', from, to)

  const meta = useLoad(async () => {
    const [branches, employees] = await Promise.all([
      supabase.from('branches').select('id,name').order('name').then(must),
      supabase.from('employees').select('id,full_name').order('full_name').then(must),
    ])
    return { branches, employees }
  })

  return (
    <div className="mx-auto max-w-5xl">
      <Segmented className="mb-2" value={view} onChange={setView} options={[['summary', 'ملخص وتحليل'], ['sales', 'الفواتير']]} />
      {pro
        ? <Segmented className="mb-2" value={period} onChange={setPeriod} options={PERIODS} />
        : <p className="mb-2 rounded-xl bg-amber-pos/15 p-2 text-center text-xs font-bold text-[#8A5A00]">النسخة المجانية: مبيعات اليوم فقط — السجل الكامل في برو</p>}
      {pro && period === 'custom' && (
        <div className="mb-2 grid grid-cols-2 gap-2">
          <input type="date" className="field" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
          <input type="date" className="field" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
        </div>
      )}
      <div className="mb-3 grid grid-cols-2 gap-2">
        {isGM
          ? <Select value={branch} onChange={setBranch}><option value="">كل الفروع</option>{meta.data?.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select>
          : <p className="rounded-xl bg-white px-4 py-3 font-bold">فرعي</p>}
        <Select value={emp} onChange={setEmp}><option value="">كل الموظفين</option>{meta.data?.employees.map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}</Select>
      </div>

      {view === 'summary'
        ? <Summary {...{ lo, hi, branch, emp, group, setGroup, currency }} />
        : <SalesList {...{ lo, hi, branch, emp, currency }} />}
    </div>
  )
}

function Summary({ lo, hi, branch, emp, group, setGroup, currency }) {
  const { data, loading, error, reload } = useLoad(async () => {
    if (group === 'product') {
      const rows = must(await supabase.rpc('report_products', { p_from: lo, p_to: hi, p_branch: branch || null }))
      return rows.map((r) => ({ bucket: r.product, orders: null, qty: r.qty, revenue: Number(r.revenue), discounts: 0, tax: 0, cost: Number(r.cost), profit: Number(r.profit) }))
    }
    const rows = must(await supabase.rpc('report_sales', { p_from: lo, p_to: hi, p_branch: branch || null, p_employee: emp || null, p_group: group }))
    return rows.map((r) => ({ ...r, bucket: group === 'payment' ? PAY_LABELS[r.bucket] || r.bucket : r.bucket, orders: Number(r.orders), revenue: Number(r.revenue), discounts: Number(r.discounts), tax: Number(r.tax), cost: Number(r.cost), profit: Number(r.profit) }))
  }, [lo, hi, branch, emp, group])

  const kpi = useMemo(() => {
    const rows = data || []
    const sum = (k) => rows.reduce((s, r) => s + (r[k] || 0), 0)
    const orders = sum('orders')
    return { orders, revenue: sum('revenue'), discounts: sum('discounts'), cost: sum('cost'), profit: sum('profit'), avg: orders ? sum('revenue') / orders : 0 }
  }, [data])

  const exp = useLoad(async () => {
    const rows = await fetchAll(() => {
      let q = supabase.from('expenses').select('amount').gte('created_at', lo).lt('created_at', hi)
      if (branch) q = q.eq('branch_id', branch)
      return q
    })
    return rows.reduce((t, r) => t + Number(r.amount), 0)
  }, [lo, hi, branch])
  const expenses = exp.data || 0

  const isProduct = group === 'product'
  const max = Math.max(1, ...(data || []).map((r) => r.revenue))

  const exportCSV = () => {
    const head = isProduct ? ['المنتج', 'الكمية', 'الإيراد', 'التكلفة', 'صافي الربح'] : ['البند', 'عدد الفواتير', 'الإيراد', 'الخصومات', 'الضريبة', 'التكلفة', 'صافي الربح']
    const rows = data.map((r) => (isProduct ? [r.bucket, r.qty, r.revenue, r.cost, r.profit] : [r.bucket, r.orders, r.revenue, r.discounts, r.tax, r.cost, r.profit]))
    downloadCSV(`report-${group}-${lo.slice(0, 10)}.csv`, head, rows)
  }

  return (
    <>
      <div className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-4">
        <Stat label="الإيراد" value={money(kpi.revenue, currency)} />
        <Stat label="صافي الربح" value={money(kpi.profit, currency)} tone={kpi.profit >= 0 ? 'text-brand' : 'text-danger'} />
        {isProduct
          ? <Stat label="التكلفة" value={money(kpi.cost, currency)} />
          : <Stat label="عدد الفواتير" value={num(kpi.orders)} />}
        {isProduct
          ? <Stat label="هامش الربح" value={`${kpi.revenue ? Math.round((kpi.profit / kpi.revenue) * 100) : 0}%`} />
          : <Stat label="متوسط الفاتورة" value={money(kpi.avg, currency)} />}
      </div>

      {!isProduct && (
        <div className="mb-3 grid grid-cols-2 gap-2">
          <Stat label="المصاريف في الفترة" value={money(expenses, currency)} tone="text-danger" />
          <Stat label="صافي الربح بعد المصاريف" value={money(kpi.profit - expenses, currency)} tone={kpi.profit - expenses >= 0 ? 'text-brand' : 'text-danger'} />
        </div>
      )}

      <Segmented className="mb-3" value={group} onChange={setGroup} options={GROUPS} />
      {loading && !data && <Loading />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {data && data.length === 0 && <Empty>لا توجد مبيعات في هذه الفترة</Empty>}
      {data && data.length > 0 && (
        <>
          <div className="mb-3 space-y-1.5 rounded-2xl border border-line bg-white p-3">
            {data.slice(0, 15).map((r) => (
              <div key={r.bucket} className="flex items-center gap-2 text-xs">
                <span className="w-24 shrink-0 truncate text-ink-soft">{r.bucket}</span>
                <span className="h-4 flex-1 overflow-hidden rounded bg-paper"><span className="block h-full rounded bg-brand" style={{ width: `${Math.max(2, (r.revenue / max) * 100)}%` }} /></span>
                <span className="w-20 shrink-0 text-end font-bold">{num(r.revenue)}</span>
              </div>
            ))}
          </div>
          <button className="btn-ghost mb-3 w-full" onClick={exportCSV}><Download size={18} /> تصدير CSV</button>
          <div className="overflow-x-auto rounded-2xl border border-line bg-white">
            <table className="w-full text-sm">
              <thead className="bg-paper"><tr><Th>{isProduct ? 'المنتج' : 'البند'}</Th><Th end>{isProduct ? 'الكمية' : 'الفواتير'}</Th><Th end>الإيراد</Th>{!isProduct && <Th end>الخصومات</Th>}<Th end>التكلفة</Th><Th end>صافي الربح</Th></tr></thead>
              <tbody className="divide-y divide-line">
                {data.map((r) => (
                  <tr key={r.bucket}><Td bold>{r.bucket}</Td><Td end>{num(isProduct ? r.qty : r.orders)}</Td><Td end>{num(r.revenue)}</Td>{!isProduct && <Td end>{num(r.discounts)}</Td>}<Td end>{num(r.cost)}</Td><Td end bold tone={r.profit < 0 ? 'text-danger' : 'text-brand'}>{num(r.profit)}</Td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-ink-mute">
            {isProduct ? 'تقرير المنتجات قبل خصم الفاتورة الإجمالي.' : 'الإيراد = إجمالي الفواتير المكتملة. الإيراد صافٍ بعد المرتجعات، وصافي الربح = الإيراد − الضريبة − تكلفة الأصناف، و«بعد المصاريف» يخصم مصاريف الفترة (لا تتأثر بفلتر الموظف).'}
          </p>
        </>
      )}
    </>
  )
}

function SalesList({ lo, hi, branch, emp, currency }) {
  const settings = useCatalog((x) => x.settings)
  const [open, setOpen] = useState(null)
  const { data, loading, error, reload } = useLoad(async () => {
    let q = supabase.from('sales')
      .select('*,employees(full_name),customers(name,phone),sale_items(*),sale_returns(created_at,total_refund,by_manager,employees(full_name))')
      .gte('created_at', lo).lt('created_at', hi).order('created_at', { ascending: false }).limit(200)
    if (branch) q = q.eq('branch_id', branch)
    if (emp) q = q.eq('employee_id', emp)
    return must(await q)
  }, [lo, hi, branch, emp])

  if (loading && !data) return <Loading />
  if (error) return <ErrorBox message={error} onRetry={reload} />
  return (
    <>
      <button className="btn-ghost mb-3 w-full" disabled={!data.length} onClick={() => downloadCSV('sales.csv', ['رقم الفاتورة', 'التاريخ', 'الموظف', 'العميل', 'الدفع', 'الحالة', 'الإجمالي', 'المسترد'], data.map((s) => [s.invoice_no, dateTime(s.created_at), s.employees?.full_name || '', s.customers?.name || '', PAY_LABELS[s.payment_method], s.status, s.total, s.refunded_amount]))}><Download size={18} /> تصدير CSV</button>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
        {data.map((s) => {
          const r = receiptFromSale(s, settings, '')
          return (
            <li key={s.id}>
              <button onClick={() => setOpen(open === s.id ? null : s.id)} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-start active:bg-paper">
                <span><span className="block font-bold">#{s.invoice_no} · {money(s.total, currency)}</span><span className="text-xs text-ink-soft">{dateTime(s.created_at)} · {s.employees?.full_name || '—'}{s.customers?.name ? ` · ${s.customers.name}` : ''}{s.note ? ` · ${s.note}` : ''}</span></span>
                <span className="flex items-center gap-1.5">
                  {s.status === 'refunded' && <Badge tone="bg-danger/10 text-danger">مسترجعة</Badge>}
                  {s.status === 'completed' && Number(s.refunded_amount) > 0 && <Badge tone="bg-amber-pos/25 text-[#8A5A00]">استرداد جزئي</Badge>}
                  <Badge>{PAY_LABELS[s.payment_method]}</Badge>
                </span>
              </button>
              {open === s.id && <div className="px-3"><InvoiceDetail r={r} onChanged={reload} /></div>}
            </li>
          )
        })}
        {data.length === 0 && <li><Empty>لا توجد فواتير</Empty></li>}
      </ul>
      {data.length === 200 && <p className="mt-2 text-center text-xs text-ink-mute">يعرض أحدث 200 فاتورة — ضيّق الفترة لرؤية الباقي.</p>}
    </>
  )
}
