import { useMemo, useRef, useState } from 'react'
import { Plus, Search, Tags, ScanBarcode, Trash2, FlaskConical, Camera, ImagePlus, Image as ImageIcon, Printer } from 'lucide-react'
import { supabase, fetchAll } from '../../lib/supabase'
import { useLoad, run, must } from '../../lib/admin'
import { money, num } from '../../lib/format'
import { compressImage, uploadProductImage, removeImageByUrl } from '../../lib/image'
import { toast } from '../../store/useToast'
import Modal from '../../components/Modal'
import UpgradeModal from '../../components/UpgradeModal'
import LabelsModal from '../../components/admin/LabelsModal'
import { atLimit, isProRow } from '../../lib/plan'
import { FREE_LIMITS } from '../../lib/config'
import BarcodeScanner from '../../components/BarcodeScanner'
import { Field, Toggle, Segmented, Loading, ErrorBox, Empty, Badge, Select } from '../../components/admin/ui'

const blank = { name: '', barcode: '', supplier_id: '', price: '', cost: '', category_id: '', unit: 'قطعة', is_composite: false, is_sellable: true, track_stock: true, is_active: true }

export default function Products() {
  const { data, loading, error, reload } = useLoad(async () => {
    const [products, categories, recipes, suppliers] = await Promise.all([
      fetchAll(() => supabase.from('products').select('*').order('name')),
      supabase.from('categories').select('*').order('sort_order').order('name').then(must),
      fetchAll(() => supabase.from('recipes').select('*')),
      supabase.from('suppliers').select('id,name').eq('is_active', true).order('name').then(must),
    ])
    const plan = await supabase.from('settings').select('plan,plan_expires_at').eq('id', 1).single().then(must)
    return { products, categories, recipes, suppliers, plan }
  })
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('all')
  const [edit, setEdit] = useState(null)
  const [cats, setCats] = useState(false)
  const [upgrade, setUpgrade] = useState(false)
  const [labels, setLabels] = useState(false)

  const list = useMemo(() => {
    if (!data) return []
    const s = q.trim().toLowerCase()
    return data.products.filter((p) => {
      if (s && !p.name.toLowerCase().includes(s) && !(p.barcode || '').includes(s)) return false
      if (filter === 'composite') return p.is_composite
      if (filter === 'raw') return !p.is_sellable
      if (filter === 'inactive') return !p.is_active
      return p.is_active
    })
  }, [data, q, filter])

  if (loading && !data) return <Loading />
  if (error) return <ErrorBox message={error} onRetry={reload} />
  const catName = (id) => data.categories.find((c) => c.id === id)

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-3 flex gap-2">
        <div className="relative flex-1">
          <Search size={18} className="absolute start-3 top-1/2 -translate-y-1/2 text-ink-mute" />
          <input className="field ps-10" placeholder="بحث بالاسم أو الباركود" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <button className="btn-ghost px-3" onClick={() => setLabels(true)} aria-label="ملصقات الباركود"><Printer size={20} /></button>
        <button className="btn-ghost px-3" onClick={() => setCats(true)} aria-label="الفئات"><Tags size={20} /></button>
        <button className="btn-primary px-4" onClick={() => (atLimit(data.plan, 'products', data.products.length) ? setUpgrade(true) : setEdit({ ...blank }))}><Plus size={20} /> منتج</button>
      </div>
      {!isProRow(data.plan) && <p className="mb-2 text-xs font-bold text-ink-soft">الباقة المجانية: {data.products.length} / {FREE_LIMITS.products} منتج</p>}
      <Segmented className="mb-3" value={filter} onChange={setFilter} options={[['all', 'النشطة'], ['composite', 'المركّبة'], ['raw', 'مواد خام'], ['inactive', 'المعطّلة']]} />

      {list.length === 0 && <Empty>لا توجد منتجات</Empty>}
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
        {list.map((p) => {
          const c = catName(p.category_id)
          const margin = p.price > 0 ? Math.round(((p.price - p.cost) / p.price) * 100) : null
          return (
            <li key={p.id}>
              <button onClick={() => setEdit({ ...p, barcode: p.barcode || '', supplier_id: p.supplier_id || '', category_id: p.category_id || '', price: String(p.price), cost: String(p.cost) })} className="flex w-full items-center gap-3 px-4 py-3 text-start active:bg-paper">
                {p.image_url
                  ? <img src={p.image_url} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-xl border border-line object-cover" />
                  : <span className="h-9 w-1.5 shrink-0 rounded-full" style={{ background: c?.color || '#DCE3DE' }} />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{p.name}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-ink-soft">
                    {c && <span>{c.name}</span>}
                    {p.barcode && <span dir="ltr">{p.barcode}</span>}
                    {p.is_composite && <Badge tone="bg-brand-soft text-brand-dark">مركّب</Badge>}
                    {!p.is_sellable && <Badge tone="bg-amber-pos/25 text-[#8A5A00]">مادة خام</Badge>}
                    {!p.is_active && <Badge tone="bg-danger/10 text-danger">معطّل</Badge>}
                  </span>
                </span>
                <span className="text-end">
                  <span className="block font-bold">{money(p.price)}</span>
                  <span className="block text-xs text-ink-soft">تكلفة {num(p.cost)}{margin !== null && ` · هامش ${margin}%`}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      {edit && <ProductForm initial={edit} data={data} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload() }} />}
      {upgrade && <UpgradeModal reason={`وصلت إلى ${FREE_LIMITS.products} منتجًا وهو حد الباقة المجانية.`} onClose={() => setUpgrade(false)} />}
      {labels && <LabelsModal products={data.products} onClose={() => setLabels(false)} onChanged={reload} />}
      {cats && <CategoriesModal categories={data.categories} onClose={() => setCats(false)} onChanged={reload} />}
    </div>
  )
}

function ProductForm({ initial, data, onClose, onSaved }) {
  const [f, setF] = useState(initial)
  const [rows, setRows] = useState(() => data.recipes.filter((r) => r.product_id === initial.id).map((r) => ({ ingredient_id: r.ingredient_id, quantity: String(r.quantity) })))
  const [scan, setScan] = useState(false)
  const [busy, setBusy] = useState(false)
  const [img, setImg] = useState(null)          // صورة جديدة مضغوطة { blob, ext, preview }
  const [imgCleared, setImgCleared] = useState(false)
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))
  const ingredients = data.products.filter((p) => !p.is_composite && p.id !== f.id && p.is_active)
  const costOf = (id) => Number(data.products.find((p) => p.id === id)?.cost || 0)
  const recipeCost = rows.reduce((s, r) => s + costOf(r.ingredient_id) * (Number(r.quantity) || 0), 0)

  const save = async () => {
    if (!f.name.trim()) return run(async () => { throw new Error('أدخل اسم المنتج') })
    setBusy(true)
    const ok = await run(async () => {
      const row = {
        name: f.name.trim(), barcode: f.barcode.trim() || null, unit: f.unit.trim() || 'قطعة',
        price: Number(f.price) || 0, cost: f.is_composite ? Math.round(recipeCost * 100) / 100 : Number(f.cost) || 0,
        category_id: f.category_id || null, supplier_id: f.supplier_id || null, is_composite: f.is_composite, is_sellable: f.is_sellable,
        track_stock: f.track_stock, is_active: f.is_active,
      }
      row.image_url = f.image_url || null
      if (img) { row.image_url = await uploadProductImage(img.blob, img.ext); if (f.image_url) removeImageByUrl(f.image_url) }
      else if (imgCleared) { if (f.image_url) removeImageByUrl(f.image_url); row.image_url = null }
      let id = f.id
      if (id) must(await supabase.from('products').update(row).eq('id', id))
      else id = must(await supabase.from('products').insert(row).select('id').single()).id
      must(await supabase.from('recipes').delete().eq('product_id', id))
      const valid = f.is_composite ? rows.filter((r) => r.ingredient_id && Number(r.quantity) > 0) : []
      if (valid.length) must(await supabase.from('recipes').insert(valid.map((r) => ({ product_id: id, ingredient_id: r.ingredient_id, quantity: Number(r.quantity) }))))
    }, 'تم الحفظ')
    setBusy(false)
    if (ok) onSaved()
  }

  return (
    <Modal wide title={f.id ? 'تعديل منتج' : 'منتج جديد'} onClose={onClose}
      footer={<div className="flex gap-2 pb-2"><button className="btn-ghost flex-1" onClick={onClose}>إلغاء</button><button className="btn-primary flex-[2]" disabled={busy} onClick={save}>{busy ? '…' : 'حفظ'}</button></div>}>
      <div className="space-y-3 pb-3">
        <ImagePicker url={img ? img.preview : imgCleared ? null : f.image_url} onPick={(v) => { setImg(v); setImgCleared(false) }} onClear={() => { setImg(null); setImgCleared(true) }} />
        <Field label="الاسم"><input className="field" value={f.name} onChange={(e) => set('name', e.target.value)} /></Field>
        <Field label="الباركود">
          <div className="flex gap-2">
            <input className="field" dir="ltr" inputMode="numeric" value={f.barcode} onChange={(e) => set('barcode', e.target.value)} />
            <button className="btn-ghost px-3" onClick={() => setScan(true)} aria-label="مسح"><ScanBarcode size={20} /></button>
          </div>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="سعر البيع"><input className="field" inputMode="decimal" value={f.price} onChange={(e) => set('price', e.target.value.replace(/[^\d.]/g, ''))} /></Field>
          <Field label={f.is_composite ? 'التكلفة (من الوصفة)' : 'التكلفة'}>
            <input className="field" inputMode="decimal" disabled={f.is_composite} value={f.is_composite ? num(recipeCost) : f.cost} onChange={(e) => set('cost', e.target.value.replace(/[^\d.]/g, ''))} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="الفئة">
            <Select value={f.category_id} onChange={(v) => set('category_id', v)}>
              <option value="">— بدون —</option>
              {data.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          <Field label="الوحدة"><input className="field" value={f.unit} onChange={(e) => set('unit', e.target.value)} /></Field>
        </div>
        {!f.is_composite && (
          <Field label="المورد الافتراضي (لقائمة النواقص)">
            <Select value={f.supplier_id || ''} onChange={(v) => set('supplier_id', v)}>
              <option value="">— بدون —</option>
              {data.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </Field>
        )}
        <Toggle label="منتج مركّب (وصفة)" hint="يخصم مكوّناته من المخزون عند كل بيع" checked={f.is_composite} onChange={(v) => set('is_composite', v)} />
        {f.is_composite && (
          <div className="space-y-2 rounded-2xl border border-line bg-paper p-3">
            <p className="flex items-center gap-2 font-bold"><FlaskConical size={18} /> المكوّنات (لكل وحدة مباعة)</p>
            {rows.map((r, i) => (
              <div key={i} className="flex gap-2">
                <Select className="flex-1" value={r.ingredient_id} onChange={(v) => setRows(rows.map((x, k) => (k === i ? { ...x, ingredient_id: v } : x)))}>
                  <option value="">اختر مكوّنًا</option>
                  {ingredients.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.unit})</option>)}
                </Select>
                <input className="field w-24 text-center" inputMode="decimal" placeholder="الكمية" value={r.quantity} onChange={(e) => setRows(rows.map((x, k) => (k === i ? { ...x, quantity: e.target.value.replace(/[^\d.]/g, '') } : x)))} />
                <button className="px-2 text-danger" onClick={() => setRows(rows.filter((_, k) => k !== i))} aria-label="حذف"><Trash2 size={18} /></button>
              </div>
            ))}
            <button className="btn-ghost w-full py-2" onClick={() => setRows([...rows, { ingredient_id: '', quantity: '' }])}><Plus size={16} /> إضافة مكوّن</button>
            <p className="text-sm text-ink-soft">تكلفة الوصفة: <b>{money(recipeCost)}</b></p>
          </div>
        )}
        <Toggle label="يظهر في الكاشير" hint="أوقفه للمواد الخام" checked={f.is_sellable} onChange={(v) => set('is_sellable', v)} />
        {!f.is_composite && <Toggle label="تتبّع المخزون" checked={f.track_stock} onChange={(v) => set('track_stock', v)} />}
        <Toggle label="نشط" hint="التعطيل يخفيه دون حذف سجلاته" checked={f.is_active} onChange={(v) => set('is_active', v)} />
      </div>
      {scan && <BarcodeScanner onScan={(c) => { set('barcode', c); setScan(false) }} onClose={() => setScan(false)} />}
    </Modal>
  )
}

function CategoriesModal({ categories, onClose, onChanged }) {
  const [name, setName] = useState('')
  const [color, setColor] = useState('#0F6B4F')
  const add = async () => {
    if (!name.trim()) return
    if (await run(async () => must(await supabase.from('categories').insert({ name: name.trim(), color, sort_order: categories.length + 1 })), 'أُضيفت الفئة')) { setName(''); onChanged() }
  }
  const upd = async (id, patch) => { if (await run(async () => must(await supabase.from('categories').update(patch).eq('id', id)))) onChanged() }
  const del = async (id) => { if (await run(async () => must(await supabase.from('categories').delete().eq('id', id)), 'حُذفت الفئة')) onChanged() }

  return (
    <Modal title="الفئات" onClose={onClose}>
      <div className="mb-4 flex gap-2">
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-12 w-12 shrink-0 rounded-xl border border-line bg-white p-1" aria-label="اللون" />
        <input className="field" placeholder="اسم فئة جديدة" value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn-primary px-4" onClick={add}><Plus size={20} /></button>
      </div>
      <ul className="space-y-2 pb-2">
        {categories.map((c) => (
          <li key={c.id} className="flex items-center gap-2">
            <input type="color" defaultValue={c.color} onBlur={(e) => e.target.value !== c.color && upd(c.id, { color: e.target.value })} className="h-10 w-10 shrink-0 rounded-lg border border-line bg-white p-1" />
            <input className="field py-2" defaultValue={c.name} onBlur={(e) => e.target.value.trim() && e.target.value !== c.name && upd(c.id, { name: e.target.value.trim() })} />
            <button className="px-2 text-danger" onClick={() => del(c.id)} aria-label="حذف"><Trash2 size={18} /></button>
          </li>
        ))}
        {categories.length === 0 && <Empty>لا توجد فئات</Empty>}
      </ul>
    </Modal>
  )
}

function ImagePicker({ url, onPick, onClear }) {
  const cam = useRef(null)
  const gal = useRef(null)
  const [busy, setBusy] = useState(false)
  const handle = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    try {
      const { blob, ext } = await compressImage(file)
      onPick({ blob, ext, preview: URL.createObjectURL(blob) })
    } catch { toast('تعذّرت معالجة الصورة', 'error') }
    finally { setBusy(false) }
  }
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-line bg-paper">
        {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : <ImageIcon className="text-ink-mute" />}
      </div>
      <div className="flex flex-1 flex-col gap-2">
        <button type="button" disabled={busy} className="btn-ghost py-2" onClick={() => cam.current?.click()}><Camera size={18} /> {busy ? '…' : 'التقاط صورة'}</button>
        <button type="button" disabled={busy} className="btn-ghost py-2" onClick={() => gal.current?.click()}><ImagePlus size={18} /> من المعرض</button>
        {url && <button type="button" className="text-sm font-bold text-danger" onClick={onClear}>إزالة الصورة</button>}
      </div>
      <input ref={cam} type="file" accept="image/*" capture="environment" className="hidden" onChange={handle} />
      <input ref={gal} type="file" accept="image/*" className="hidden" onChange={handle} />
    </div>
  )
}
