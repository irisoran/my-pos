import { useState } from 'react'
import { Plus, Trash2, PackageCheck } from 'lucide-react'
import { supabase, fetchAll } from '../../lib/supabase'
import { useLoad, run, must } from '../../lib/admin'
import { useSession } from '../../store/useSession'
import { useCatalog } from '../../store/useCatalog'
import { dateTime, money, num } from '../../lib/format'
import Modal from '../../components/Modal'
import { Field, Segmented, Select, Loading, ErrorBox, Empty, Badge } from '../../components/admin/ui'

const STATUS = { draft: ['مسودة', 'bg-amber-pos/25 text-[#8A5A00]'], received: ['مستلمة', 'bg-brand-soft text-brand-dark'], cancelled: ['ملغاة', 'bg-danger/10 text-danger'] }
const dec = (v) => v.replace(/[^\d.]/g, '')

export default function Purchases() {
  const [tab, setTab] = useState('po')
  const { data, loading, error, reload } = useLoad(async () => {
    const [suppliers, branches, products, orders] = await Promise.all([
      supabase.from('suppliers').select('*').order('name').then(must),
      supabase.from('branches').select('id,name').order('name').then(must),
      fetchAll(() => supabase.from('products').select('id,name,cost,unit,is_composite,is_active').order('name')),
      supabase.from('purchase_orders').select('*,purchase_order_items(product_id,quantity,unit_cost,line_total)').order('created_at', { ascending: false }).limit(100).then(must),
    ])
    return { suppliers, branches, products: products.filter((p) => p.is_active && !p.is_composite), orders }
  })
  if (loading && !data) return <Loading />
  if (error) return <ErrorBox message={error} onRetry={reload} />
  return (
    <div className="mx-auto max-w-3xl">
      <Segmented className="mb-3" value={tab} onChange={setTab} options={[['po', 'فواتير الشراء'], ['sup', 'الموردون']]} />
      {tab === 'po' ? <Orders data={data} reload={reload} /> : <Suppliers data={data} reload={reload} />}
    </div>
  )
}

function Orders({ data, reload }) {
  const [edit, setEdit] = useState(null)
  const sName = (id) => data.suppliers.find((s) => s.id === id)?.name || 'بدون مورد'
  const { employee, branch } = useSession()
  const blank = { branch_id: employee.role === 'general_manager' ? branch.id : employee.branch_id || branch.id, supplier_id: '', invoice_ref: '', paid: '', note: '', status: 'draft', items: [] }
  return (
    <>
      <button className="btn-primary mb-3 w-full" onClick={() => setEdit(blank)}><Plus size={20} /> فاتورة شراء جديدة</button>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
        {data.orders.map((o) => {
          const total = o.status === 'received' ? o.total : o.purchase_order_items.reduce((a, i) => a + Number(i.line_total), 0)
          const [label, tone] = STATUS[o.status]
          return (
            <li key={o.id}>
              <button onClick={() => setEdit({ ...o, supplier_id: o.supplier_id || '', invoice_ref: o.invoice_ref || '', note: o.note || '', paid: String(o.paid || ''), items: o.purchase_order_items.map((i) => ({ product_id: i.product_id, quantity: String(i.quantity), unit_cost: String(i.unit_cost) })) })} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-start active:bg-paper">
                <span><span className="block font-bold">{sName(o.supplier_id)}{o.invoice_ref ? ` · ${o.invoice_ref}` : ''}</span><span className="text-xs text-ink-soft">{dateTime(o.created_at)} · {o.purchase_order_items.length} صنف</span></span>
                <span className="text-end"><span className="block font-bold">{money(total)}</span><Badge tone={tone}>{label}</Badge></span>
              </button>
            </li>
          )
        })}
        {data.orders.length === 0 && <li><Empty>لا توجد فواتير شراء</Empty></li>}
      </ul>
      {edit && <OrderForm initial={edit} data={data} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload() }} />}
    </>
  )
}

function OrderForm({ initial, data, onClose, onSaved }) {
  const { employee } = useSession()
  const cur = useCatalog((s) => s.settings.currency)
  const [f, setF] = useState(initial)
  const [busy, setBusy] = useState(false)
  const locked = f.status !== 'draft'
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))
  const setItem = (i, patch) => set('items', f.items.map((x, k) => (k === i ? { ...x, ...patch } : x)))
  const total = f.items.reduce((a, i) => a + (Number(i.quantity) || 0) * (Number(i.unit_cost) || 0), 0)
  const valid = f.items.filter((i) => i.product_id && Number(i.quantity) > 0)

  const save = async (receive) => {
    if (!valid.length) return run(async () => { throw new Error('أضف صنفًا واحدًا على الأقل بكمية صحيحة') })
    setBusy(true)
    const ok = await run(async () => {
      const head = { branch_id: f.branch_id, supplier_id: f.supplier_id || null, invoice_ref: f.invoice_ref || null, paid: Number(f.paid) || 0, note: f.note || null }
      let id = f.id
      if (id) {
        must(await supabase.from('purchase_orders').update(head).eq('id', id))
        must(await supabase.from('purchase_order_items').delete().eq('po_id', id))
      } else {
        id = must(await supabase.from('purchase_orders').insert({ ...head, created_by: employee.id }).select('id').single()).id
      }
      must(await supabase.from('purchase_order_items').insert(valid.map((i) => ({ po_id: id, product_id: i.product_id, quantity: Number(i.quantity), unit_cost: Number(i.unit_cost) || 0 }))))
      if (receive) must(await supabase.rpc('receive_purchase_order', { p_po: id }))
    }, receive ? 'تم الاستلام وتحديث المخزون والتكلفة' : 'حُفظت المسودة')
    setBusy(false)
    if (ok) onSaved()
  }

  const remove = async () => {
    if (await run(async () => must(await supabase.from('purchase_orders').delete().eq('id', f.id)), 'حُذفت المسودة')) onSaved()
  }

  return (
    <Modal wide title={f.id ? (locked ? 'فاتورة شراء (مستلمة)' : 'تعديل مسودة') : 'فاتورة شراء جديدة'} onClose={onClose}
      footer={locked ? null : (
        <div className="flex gap-2 pb-2">
          {f.id && <button className="btn-ghost px-3 text-danger" disabled={busy} onClick={remove} aria-label="حذف"><Trash2 size={18} /></button>}
          <button className="btn-ghost flex-1" disabled={busy} onClick={() => save(false)}>حفظ مسودة</button>
          <button className="btn-primary flex-[2]" disabled={busy} onClick={() => save(true)}><PackageCheck size={18} /> {busy ? '…' : 'حفظ واستلام'}</button>
        </div>
      )}>
      <div className="space-y-3 pb-3">
        {locked && <p className="rounded-xl bg-brand-soft p-3 text-sm font-medium text-brand-dark">هذه الفاتورة استُلمت وحُدّث المخزون والتكلفة، ولا يمكن تعديلها.</p>}
        <div className="grid grid-cols-2 gap-3">
          <Field label="المورد"><Select value={f.supplier_id} onChange={(v) => set('supplier_id', v)}><option value="">— بدون —</option>{data.suppliers.filter((s) => s.is_active || s.id === f.supplier_id).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
          <Field label="فرع الاستلام"><Select value={f.branch_id} onChange={(v) => set('branch_id', v)}>{(employee.role === 'general_manager' ? data.branches : data.branches.filter((b) => b.id === f.branch_id)).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
          <Field label="رقم فاتورة المورد"><input className="field" value={f.invoice_ref} onChange={(e) => set('invoice_ref', e.target.value)} /></Field>
          <Field label={`المدفوع (${cur})`}><input className="field" inputMode="decimal" value={f.paid} onChange={(e) => set('paid', dec(e.target.value))} /></Field>
        </div>
        <div className="space-y-2 rounded-2xl border border-line bg-paper p-3">
          <p className="font-bold">الأصناف</p>
          {f.items.map((it, i) => (
            <div key={i} className="grid grid-cols-[1fr_5rem_5.5rem_auto] items-center gap-2">
              <Select value={it.product_id} onChange={(v) => setItem(i, { product_id: v, unit_cost: String(data.products.find((p) => p.id === v)?.cost ?? '') })}>
                <option value="">اختر منتجًا</option>{data.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>
              <input disabled={locked} className="field px-2 text-center" inputMode="decimal" placeholder="الكمية" value={it.quantity} onChange={(e) => setItem(i, { quantity: dec(e.target.value) })} />
              <input disabled={locked} className="field px-2 text-center" inputMode="decimal" placeholder="التكلفة" value={it.unit_cost} onChange={(e) => setItem(i, { unit_cost: dec(e.target.value) })} />
              {!locked && <button className="text-danger" onClick={() => set('items', f.items.filter((_, k) => k !== i))} aria-label="حذف"><Trash2 size={18} /></button>}
            </div>
          ))}
          {!locked && <button className="btn-ghost w-full py-2" onClick={() => set('items', [...f.items, { product_id: '', quantity: '', unit_cost: '' }])}><Plus size={16} /> إضافة صنف</button>}
          <p className="text-end font-bold">الإجمالي: {money(total, cur)}</p>
        </div>
        <Field label="ملاحظة"><input disabled={locked} className="field" value={f.note} onChange={(e) => set('note', e.target.value)} /></Field>
        {!locked && <p className="text-xs text-ink-mute">عند «حفظ واستلام» يزيد المخزون ويُحدَّث سعر تكلفة كل صنف بالمتوسط المرجّح (قديم × كميته + جديد × كميته).</p>}
      </div>
    </Modal>
  )
}

function Suppliers({ data, reload }) {
  const [edit, setEdit] = useState(null)
  return (
    <>
      <button className="btn-primary mb-3 w-full" onClick={() => setEdit({ name: '', phone: '', address: '', note: '', is_active: true })}><Plus size={20} /> مورد جديد</button>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
        {data.suppliers.map((s) => (
          <li key={s.id}>
            <button onClick={() => setEdit({ ...s, phone: s.phone || '', address: s.address || '', note: s.note || '' })} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-start active:bg-paper">
              <span><span className="block font-bold">{s.name}</span><span dir="ltr" className="block text-start text-sm text-ink-soft">{s.phone || '—'}</span></span>
              {!s.is_active && <Badge tone="bg-danger/10 text-danger">معطّل</Badge>}
            </button>
          </li>
        ))}
        {data.suppliers.length === 0 && <li><Empty>لا يوجد موردون</Empty></li>}
      </ul>
      {edit && <SupplierForm initial={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload() }} />}
    </>
  )
}

function SupplierForm({ initial, onClose, onSaved }) {
  const [f, setF] = useState(initial)
  const [busy, setBusy] = useState(false)
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))
  const save = async () => {
    if (!f.name.trim()) return run(async () => { throw new Error('أدخل اسم المورد') })
    setBusy(true)
    const row = { name: f.name.trim(), phone: f.phone || null, address: f.address || null, note: f.note || null, is_active: f.is_active }
    const ok = await run(async () => (f.id ? must(await supabase.from('suppliers').update(row).eq('id', f.id)) : must(await supabase.from('suppliers').insert(row))), 'تم الحفظ')
    setBusy(false)
    if (ok) onSaved()
  }
  return (
    <Modal title={f.id ? 'تعديل مورد' : 'مورد جديد'} onClose={onClose} footer={<button className="btn-primary mb-2 w-full" disabled={busy} onClick={save}>{busy ? '…' : 'حفظ'}</button>}>
      <div className="space-y-3 pb-3">
        <Field label="الاسم"><input className="field" value={f.name} onChange={(e) => set('name', e.target.value)} /></Field>
        <Field label="الهاتف"><input className="field" dir="ltr" inputMode="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} /></Field>
        <Field label="العنوان"><input className="field" value={f.address} onChange={(e) => set('address', e.target.value)} /></Field>
        <Field label="ملاحظة"><input className="field" value={f.note} onChange={(e) => set('note', e.target.value)} /></Field>
        <label className="flex items-center justify-between rounded-xl border border-line px-3 py-2.5"><span className="font-medium">نشط</span><input type="checkbox" className="h-5 w-5 accent-[#0F6B4F]" checked={f.is_active} onChange={(e) => set('is_active', e.target.checked)} /></label>
      </div>
    </Modal>
  )
}
