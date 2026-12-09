import { useEffect, useMemo, useState } from 'react'
import { Search, ArrowLeftRight, Download, MessageCircle, Copy } from 'lucide-react'
import { supabase, fetchAll } from '../../lib/supabase'
import { useLoad, run, must, TYPE_LABELS } from '../../lib/admin'
import { useSession } from '../../store/useSession'
import { downloadCSV } from '../../lib/csv'
import { openWhatsApp } from '../../lib/whatsapp'
import { useCatalog } from '../../store/useCatalog'
import { toast } from '../../store/useToast'
import { dateTime, money, num } from '../../lib/format'
import Modal from '../../components/Modal'
import { Field, Segmented, Loading, ErrorBox, Empty, Badge, Select, Stat, Th, Td } from '../../components/admin/ui'

export default function Inventory() {
  const { employee } = useSession()
  const isGM = employee.role === 'general_manager'
  const [tab, setTab] = useState('stock')
  const [branchId, setBranchId] = useState(isGM ? '' : employee.branch_id)

  const base = useLoad(async () => {
    const [branches, products] = await Promise.all([
      supabase.from('branches').select('id,name').eq('is_active', true).order('name').then(must),
      fetchAll(() => supabase.from('products').select('id,name,barcode,unit,cost,price,is_composite,track_stock,is_active,supplier_id').order('name')),
    ])
    return { branches, products }
  })
  useEffect(() => { if (isGM && !branchId && base.data?.branches[0]) setBranchId(base.data.branches[0].id) }, [base.data])

  const stock = useLoad(async () => {
    if (!branchId) return {}
    const rows = await fetchAll(() => supabase.from('inventory').select('product_id,quantity,low_stock_threshold').eq('branch_id', branchId))
    return Object.fromEntries(rows.map((r) => [r.product_id, { q: Number(r.quantity), low: Number(r.low_stock_threshold) }]))
  }, [branchId])

  if (base.loading && !base.data) return <Loading />
  if (base.error) return <ErrorBox message={base.error} onRetry={base.reload} />
  const { branches, products } = base.data
  const tracked = products.filter((p) => p.is_active && !p.is_composite && p.track_stock)
  const props = { branchId, branches, products: tracked, stock: stock.data || {}, reload: stock.reload, isGM }

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row">
        {isGM
          ? <Select className="sm:max-w-xs" value={branchId} onChange={setBranchId}><option value="">كل الفروع</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select>
          : <p className="rounded-xl bg-white px-4 py-3 font-bold">{branches.find((b) => b.id === branchId)?.name}</p>}
        <Segmented className="flex-1" value={tab} onChange={setTab} options={[['stock', 'المخزون'], ['transfer', 'التحويل'], ['shop', 'النواقص'], ['stocktake', 'الجرد'], ['valuation', 'التقييم'], ['log', 'السجل']]} />
      </div>
      {!branchId && ['stock', 'transfer', 'stocktake', 'shop'].includes(tab) && <Empty>اختر فرعًا محددًا</Empty>}
      {branchId && tab === 'stock' && <StockTab {...props} />}
      {branchId && tab === 'transfer' && <TransferTab {...props} />}
      {branchId && tab === 'shop' && <ShopTab {...props} />}
      {branchId && tab === 'stocktake' && <StocktakeTab {...props} />}
      {tab === 'valuation' && <ValuationTab branchId={branchId} />}
      {tab === 'log' && <LogTab branchId={branchId} />}
    </div>
  )
}

const numInput = (v) => v.replace(/[^\d.\-]/g, '')

function StockTab({ branchId, products, stock, reload }) {
  const [q, setQ] = useState('')
  const [lowOnly, setLowOnly] = useState(false)
  const [sel, setSel] = useState(null)
  const list = products.filter((p) => {
    const s = stock[p.id]
    const isLow = s && s.q <= s.low
    return (!q.trim() || p.name.toLowerCase().includes(q.trim().toLowerCase()) || (p.barcode || '').includes(q.trim())) && (!lowOnly || isLow || !s)
  })
  return (
    <>
      <div className="mb-3 flex gap-2">
        <div className="relative flex-1"><Search size={18} className="absolute start-3 top-1/2 -translate-y-1/2 text-ink-mute" /><input className="field ps-10" placeholder="بحث" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <button onClick={() => setLowOnly(!lowOnly)} className={`btn ${lowOnly ? 'bg-amber-pos text-white' : 'btn-ghost'}`}>النقص فقط</button>
      </div>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
        {list.map((p) => {
          const s = stock[p.id] || { q: 0, low: 0 }
          const tone = s.q <= 0 ? 'bg-danger/10 text-danger' : s.q <= s.low ? 'bg-amber-pos/25 text-[#8A5A00]' : 'bg-brand-soft text-brand-dark'
          return (
            <li key={p.id}>
              <button onClick={() => setSel(p)} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-start active:bg-paper">
                <span className="min-w-0"><span className="block truncate font-bold">{p.name}</span><span className="text-xs text-ink-soft">حد التنبيه: {num(s.low)} {p.unit}</span></span>
                <Badge tone={tone}>{num(s.q)} {p.unit}</Badge>
              </button>
            </li>
          )
        })}
        {list.length === 0 && <li><Empty>لا توجد نتائج</Empty></li>}
      </ul>
      {sel && <StockAction product={sel} cur={stock[sel.id]} branchId={branchId} onClose={() => setSel(null)} onDone={() => { setSel(null); reload() }} />}
    </>
  )
}

function StockAction({ product, cur, branchId, onClose, onDone }) {
  const [type, setType] = useState('receive')
  const [qty, setQty] = useState('')
  const [note, setNote] = useState('')
  const [thr, setThr] = useState(cur ? String(cur.low) : '')
  const [busy, setBusy] = useState(false)
  const submit = async () => {
    setBusy(true)
    const ok = await run(async () => must(await supabase.rpc('admin_inventory', {
      p_product: product.id, p_branch: branchId, p_type: type,
      p_qty: qty === '' ? null : Number(qty), p_note: note || null, p_threshold: thr === '' ? null : Number(thr),
    })), 'تم التحديث')
    setBusy(false)
    if (ok) onDone()
  }
  return (
    <Modal title={product.name} onClose={onClose} footer={<button className="btn-primary mb-2 w-full" disabled={busy} onClick={submit}>{busy ? '…' : 'حفظ'}</button>}>
      <p className="mb-3 text-sm text-ink-soft">الكمية الحالية: <b>{num(cur?.q ?? 0)} {product.unit}</b></p>
      <div className="space-y-3 pb-3">
        <Segmented value={type} onChange={setType} options={[['receive', 'استلام'], ['damage', 'تلف'], ['adjustment', 'تعديل ±']]} />
        <Field label="الكمية" hint={type === 'adjustment' ? 'موجب للزيادة وسالب للنقصان' : undefined}><input autoFocus className="field text-center text-xl font-bold" inputMode="decimal" value={qty} onChange={(e) => setQty(numInput(e.target.value))} /></Field>
        <Field label="ملاحظة (اختياري)"><input className="field" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <Field label="حد التنبيه للنقص"><input className="field" inputMode="decimal" value={thr} onChange={(e) => setThr(numInput(e.target.value))} /></Field>
      </div>
    </Modal>
  )
}

function TransferTab({ branchId, branches, products, stock, reload, isGM }) {
  const [product, setProduct] = useState('')
  const [to, setTo] = useState('')
  const [qty, setQty] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const avail = stock[product]?.q ?? 0
  const submit = async () => {
    setBusy(true)
    const ok = await run(async () => must(await supabase.rpc('admin_transfer', { p_product: product, p_from: branchId, p_to: to, p_qty: Number(qty), p_note: note || null })), 'تم التحويل')
    setBusy(false)
    if (ok) { setQty(''); setNote(''); reload() }
  }
  return (
    <div className="space-y-3 rounded-2xl border border-line bg-white p-4">
      <p className="flex items-center gap-2 font-bold"><ArrowLeftRight size={18} /> من: {branches.find((b) => b.id === branchId)?.name}</p>
      <Field label="المنتج">
        <Select value={product} onChange={setProduct}><option value="">اختر منتجًا</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
      </Field>
      {product && <p className="text-sm text-ink-soft">المتاح في هذا الفرع: <b>{num(avail)}</b></p>}
      <Field label="إلى فرع"><Select value={to} onChange={setTo}><option value="">اختر الفرع</option>{branches.filter((b) => b.id !== branchId).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
      <Field label="الكمية"><input className="field text-center text-xl font-bold" inputMode="decimal" value={qty} onChange={(e) => setQty(numInput(e.target.value))} /></Field>
      <Field label="ملاحظة (اختياري)"><input className="field" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      <button className="btn-primary w-full" disabled={busy || !product || !to || !(Number(qty) > 0)} onClick={submit}>{busy ? '…' : 'تنفيذ التحويل'}</button>
    </div>
  )
}

function StocktakeTab({ branchId, products, stock, reload }) {
  const [counts, setCounts] = useState({})
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const entries = Object.entries(counts).filter(([, v]) => v !== '')
  const list = products.filter((p) => !q.trim() || p.name.toLowerCase().includes(q.trim().toLowerCase()) || (p.barcode || '').includes(q.trim()))

  const apply = async () => {
    setBusy(true)
    const ok = await run(async () => {
      for (const [id, v] of entries) must(await supabase.rpc('admin_inventory', { p_product: id, p_branch: branchId, p_type: 'stocktake', p_qty: Number(v), p_note: 'جرد' }))
    }, `تم اعتماد جرد ${entries.length} منتج`)
    setBusy(false)
    if (ok) { setCounts({}); reload() }
  }
  return (
    <>
      <input className="field mb-3" placeholder="بحث" value={q} onChange={(e) => setQ(e.target.value)} />
      <p className="mb-2 text-sm text-ink-soft">أدخل الكمية المعدودة فعليًا؛ المنتجات التي تتركها فارغة لا تتغيّر.</p>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
        {list.map((p) => {
          const sys = stock[p.id]?.q ?? 0
          const v = counts[p.id] ?? ''
          const diff = v === '' ? null : Number(v) - sys
          return (
            <li key={p.id} className="flex items-center gap-3 px-4 py-2.5">
              <span className="min-w-0 flex-1"><span className="block truncate font-bold">{p.name}</span><span className="text-xs text-ink-soft">بالنظام: {num(sys)}</span></span>
              {diff !== null && diff !== 0 && <span className={`text-sm font-bold ${diff < 0 ? 'text-danger' : 'text-brand'}`} dir="ltr">{diff > 0 ? '+' : ''}{num(diff)}</span>}
              <input className="field w-24 py-2 text-center font-bold" inputMode="decimal" placeholder="—" value={v} onChange={(e) => setCounts({ ...counts, [p.id]: numInput(e.target.value) })} />
            </li>
          )
        })}
      </ul>
      <div className="sticky bottom-0 -mx-3 mt-3 border-t border-line bg-paper p-3">
        <button className="btn-primary w-full" disabled={busy || entries.length === 0} onClick={apply}>{busy ? '…' : `اعتماد الجرد (${entries.length})`}</button>
      </div>
    </>
  )
}

function ValuationTab({ branchId }) {
  const { data, loading, error, reload } = useLoad(async () => must(await supabase.rpc('report_inventory', { p_branch: branchId || null })), [branchId])
  const tot = useMemo(() => (data || []).reduce((a, r) => ({ cost: a.cost + Number(r.cost_value), retail: a.retail + Number(r.retail_value) }), { cost: 0, retail: 0 }), [data])
  if (loading && !data) return <Loading />
  if (error) return <ErrorBox message={error} onRetry={reload} />
  return (
    <>
      <div className="mb-3 grid grid-cols-3 gap-2">
        <Stat label="القيمة بالتكلفة" value={money(tot.cost)} />
        <Stat label="القيمة بسعر البيع" value={money(tot.retail)} />
        <Stat label="الربح المتوقع" value={money(tot.retail - tot.cost)} tone="text-brand" />
      </div>
      <button className="btn-ghost mb-3 w-full" onClick={() => downloadCSV('inventory-valuation.csv', ['الفرع', 'المنتج', 'الكمية', 'قيمة التكلفة', 'قيمة البيع'], data.map((r) => [r.branch, r.product, r.qty, r.cost_value, r.retail_value]))}><Download size={18} /> تصدير CSV</button>
      <div className="overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full text-sm"><thead className="bg-paper"><tr><Th>الفرع</Th><Th>المنتج</Th><Th end>الكمية</Th><Th end>التكلفة</Th><Th end>البيع</Th></tr></thead>
          <tbody className="divide-y divide-line">
            {data.map((r, i) => <tr key={i}><Td>{r.branch}</Td><Td bold>{r.product}</Td><Td end tone={r.low ? 'text-danger' : ''}>{num(r.qty)}</Td><Td end>{num(r.cost_value)}</Td><Td end>{num(r.retail_value)}</Td></tr>)}
          </tbody></table>
        {data.length === 0 && <Empty>لا توجد بيانات مخزون</Empty>}
      </div>
    </>
  )
}

function LogTab({ branchId }) {
  const { data, loading, error, reload } = useLoad(async () => {
    let qy = supabase.from('inventory_logs').select('id,type,quantity_change,quantity_after,note,created_at,products(name),employees(full_name)').order('created_at', { ascending: false }).limit(100)
    if (branchId) qy = qy.eq('branch_id', branchId)
    return must(await qy)
  }, [branchId])
  if (loading && !data) return <Loading />
  if (error) return <ErrorBox message={error} onRetry={reload} />
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
      {data.map((l) => (
        <li key={l.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
          <span className="min-w-0">
            <span className="block truncate font-bold">{l.products?.name}</span>
            <span className="text-xs text-ink-soft">{TYPE_LABELS[l.type]} · {l.employees?.full_name || '—'} · {dateTime(l.created_at)}{l.note ? ` · ${l.note}` : ''}</span>
          </span>
          <span className="text-end"><span className={`block font-bold ${l.quantity_change < 0 ? 'text-danger' : 'text-brand'}`} dir="ltr">{l.quantity_change > 0 ? '+' : ''}{num(l.quantity_change)}</span><span className="text-xs text-ink-soft">الرصيد {num(l.quantity_after)}</span></span>
        </li>
      ))}
      {data.length === 0 && <li><Empty>لا توجد حركات</Empty></li>}
    </ul>
  )
}

/** قائمة النواقص الذكية: كل منتج وصل أو نزل عن حد التنبيه، مجمّعة حسب المورد، وجاهزة للإرسال عبر واتساب */
function ShopTab({ branchId, branches, products, stock }) {
  const store = useCatalog((s) => s.settings.store_name)
  const suppliers = useLoad(async () => must(await supabase.from('suppliers').select('id,name,phone').order('name')))
  const [qty, setQty] = useState({})

  const low = useMemo(() => products.filter((p) => stock[p.id] && stock[p.id].q <= stock[p.id].low)
    .map((p) => ({ ...p, q: stock[p.id].q, min: stock[p.id].low, need: Math.max(Math.ceil(stock[p.id].low * 2 - stock[p.id].q), 1) })), [products, stock])
  const groups = useMemo(() => {
    const m = new Map()
    for (const p of low) {
      const key = p.supplier_id || 'none'
      if (!m.has(key)) m.set(key, { key, sup: (suppliers.data || []).find((x) => x.id === p.supplier_id) || null, items: [] })
      m.get(key).items.push(p)
    }
    return [...m.values()].sort((a, b) => (a.sup ? 0 : 1) - (b.sup ? 0 : 1))
  }, [low, suppliers.data])

  const amount = (p) => (qty[p.id] ?? p.need)
  const text = (g) => {
    const lines = g.items.filter((p) => Number(amount(p)) > 0).map((p) => `• ${p.name} × ${num(amount(p))} ${p.unit}`)
    return [`السلام عليكم ${g.sup ? g.sup.name : ''} 👋`, `طلبية جديدة لمتجر *${store}* (${branches.find((b) => b.id === branchId)?.name || ''}):`, ...lines, 'نرجو تأكيد التوفر والسعر. شكرًا 🙏'].join('\n')
  }
  const send = (g) => {
    if (g.sup?.phone && openWhatsApp(g.sup.phone, text(g))) return
    window.open(`https://wa.me/?text=${encodeURIComponent(text(g))}`, '_blank', 'noopener') // يختار المستخدم جهة الاتصال
  }
  const copy = async (g) => { try { await navigator.clipboard.writeText(text(g)); toast('تم النسخ ✓', 'success') } catch { toast('تعذّر النسخ', 'error') } }

  if (suppliers.loading && !suppliers.data) return <Loading />
  if (!low.length) return <Empty>لا نواقص حاليًا 🎉 كل المنتجات فوق حد التنبيه</Empty>
  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-soft">{low.length} منتجًا وصل أو نزل عن حد التنبيه. عدّل الكميات ثم أرسل لكل مورد طلبيته.</p>
      {groups.map((g) => (
        <section key={g.key} className="overflow-hidden rounded-2xl border border-line bg-white">
          <header className="flex items-center justify-between gap-2 bg-paper px-4 py-2.5">
            <p className="font-bold">{g.sup ? g.sup.name : 'بدون مورد محدد'}</p>
            <span className="flex gap-1.5">
              <button className="rounded-lg bg-white p-2" onClick={() => copy(g)} aria-label="نسخ"><Copy size={16} /></button>
              <button className="btn w-auto bg-[#25D366] px-3 py-1.5 text-sm text-white" onClick={() => send(g)}><MessageCircle size={16} /> إرسال الطلبية</button>
            </span>
          </header>
          <ul className="divide-y divide-line">
            {g.items.map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-4 py-2.5">
                <span className="min-w-0 flex-1"><span className="block truncate font-bold">{p.name}</span><span className="text-xs text-ink-soft">المتوفر {num(p.q)} · الحد {num(p.min)} {p.unit}</span></span>
                <input inputMode="decimal" className="field w-20 py-2 text-center font-bold" value={amount(p)} onChange={(e) => setQty({ ...qty, [p.id]: e.target.value.replace(/[^\d.]/g, '') })} aria-label="الكمية المطلوبة" />
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="text-xs text-ink-mute">الكمية المقترحة = ضعف حد التنبيه ناقص المتوفر. عيّن المورد الافتراضي لكل منتج من نافذة المنتج ليُجمَّع تلقائيًا، وأضف رقم هاتف المورد من «الموردون».</p>
    </div>
  )
}
