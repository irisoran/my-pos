import { useMemo, useState } from 'react'
import { Printer, Wand2, Search } from 'lucide-react'
import Modal from '../Modal'
import { supabase } from '../../lib/supabase'
import { run, must } from '../../lib/admin'
import { randomInternalEan, printableBarcode } from '../../lib/ean13'
import { LAYOUTS, buildLabelsPdf } from '../../lib/labels'
import { shareOrDownload } from '../../lib/pdf'
import { toast } from '../../store/useToast'
import { money } from '../../lib/format'
import { Select, Segmented, Badge } from './ui'

/** ملصقات الباركود: يولّد EAN-13 داخليًا للمنتجات بدون باركود ثم يصدّر PDF من الهاتف */
export default function LabelsModal({ products: initial, onClose, onChanged }) {
  const [products, setProducts] = useState(() => initial.filter((p) => p.is_active && p.is_sellable))
  const [picked, setPicked] = useState({})        // id -> نسخ
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('all')
  const [layout, setLayout] = useState('a4_24')
  const [border, setBorder] = useState(true)
  const [busy, setBusy] = useState(false)

  const missing = products.filter((p) => !p.barcode)
  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return products.filter((p) => (filter === 'all' || (filter === 'missing' ? !p.barcode : !!p.barcode)) && (!s || p.name.toLowerCase().includes(s)))
  }, [products, q, filter])
  const chosen = products.filter((p) => picked[p.id] > 0)

  const toggle = (p) => setPicked((x) => ({ ...x, [p.id]: x[p.id] > 0 ? 0 : 1 }))
  const selectAll = () => setPicked(Object.fromEntries(list.map((p) => [p.id, picked[p.id] || 1])))

  const generate = async () => {
    setBusy(true)
    const used = new Set(products.map((p) => p.barcode).filter(Boolean))
    let done = 0
    const ok = await run(async () => {
      for (const p of missing) {
        for (let tries = 0; tries < 8; tries++) {
          let code = randomInternalEan()
          while (used.has(code)) code = randomInternalEan()
          const { error } = await supabase.from('products').update({ barcode: code }).eq('id', p.id)
          if (!error) { used.add(code); p.barcode = code; done++; break }
          if (error.code !== '23505') throw error
        }
      }
    })
    setProducts([...products])
    setBusy(false)
    if (ok) { toast(`تم توليد ${done} باركود`, 'success'); onChanged?.() }
  }

  const makePdf = async () => {
    const items = chosen.map((p) => ({ name: p.name, price: p.price, barcode: p.barcode, copies: picked[p.id] }))
    const bad = items.filter((i) => !printableBarcode(i.barcode))
    const good = items.filter((i) => printableBarcode(i.barcode))
    if (!good.length) return toast('لا توجد منتجات بباركود قابل للطباعة. ولّد الباركود الناقص أولًا.', 'error')
    setBusy(true)
    try {
      const bytes = await buildLabelsPdf(good, layout, { border })
      const r = await shareOrDownload(bytes, 'barcode-labels.pdf')
      if (bad.length) toast(`تم تخطي ${bad.length} منتجًا بباركود غير مدعوم`, 'info')
      else if (r !== 'cancelled') toast('تم إنشاء ملف PDF ✓', 'success')
    } catch (e) { toast(e.message || 'تعذّر إنشاء الملف', 'error') }
    finally { setBusy(false) }
  }

  return (
    <Modal wide title="ملصقات الباركود (PDF)" onClose={onClose}
      footer={<button className="btn-primary mb-2 w-full py-3" disabled={busy || !chosen.length} onClick={makePdf}><Printer size={18} /> {busy ? '…' : `إنشاء PDF (${chosen.reduce((n, p) => n + picked[p.id], 0)} ملصق)`}</button>}>
      <div className="space-y-3 pb-3">
        {missing.length > 0 && (
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-amber-pos/15 p-3">
            <p className="text-sm font-medium text-[#8A5A00]">{missing.length} منتجًا بلا باركود</p>
            <button className="btn-primary px-3 py-2 text-sm" disabled={busy} onClick={generate}><Wand2 size={16} /> توليد تلقائي</button>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2">
          <Select value={layout} onChange={setLayout}>{Object.entries(LAYOUTS).map(([k, l]) => <option key={k} value={k}>{l.name}</option>)}</Select>
          <label className="flex items-center justify-between rounded-xl border border-line bg-white px-3 text-sm font-medium"><span>إطار قص</span><input type="checkbox" className="h-5 w-5 accent-[#0F6B4F]" checked={border} onChange={(e) => setBorder(e.target.checked)} /></label>
        </div>
        <div className="flex gap-2">
          <div className="relative flex-1"><Search size={16} className="absolute start-3 top-1/2 -translate-y-1/2 text-ink-mute" /><input className="field ps-9" placeholder="بحث" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <button className="btn-ghost px-3 text-sm" onClick={selectAll}>تحديد الكل</button>
        </div>
        <Segmented value={filter} onChange={setFilter} options={[['all', 'الكل'], ['missing', 'بلا باركود'], ['has', 'بباركود']]} />
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
          {list.map((p) => {
            const ok = !p.barcode || printableBarcode(p.barcode)
            return (
              <li key={p.id} className="flex items-center gap-3 px-3 py-2.5">
                <input type="checkbox" className="h-5 w-5 accent-[#0F6B4F]" checked={picked[p.id] > 0} onChange={() => toggle(p)} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{p.name}</span>
                  <span dir="ltr" className="block text-start text-xs text-ink-soft">{p.barcode || '— بلا باركود —'} · {money(p.price)}</span>
                </span>
                {!ok && <Badge tone="bg-danger/10 text-danger">غير مدعوم</Badge>}
                {picked[p.id] > 0 && <input inputMode="numeric" className="w-14 rounded-lg border border-line px-1 py-1.5 text-center font-bold" value={picked[p.id]} onChange={(e) => setPicked({ ...picked, [p.id]: Math.min(200, Number(e.target.value.replace(/\D/g, '')) || 1) })} aria-label="عدد النسخ" />}
              </li>
            )
          })}
        </ul>
        <p className="text-xs text-ink-mute">الباركود المولَّد EAN-13 داخلي (يبدأ بـ 200) لا يتعارض مع باركودات المصنّعين. الباركودات غير الصالحة (رقم تحقق خاطئ أو صيغة غير EAN) لا تُطبع.</p>
      </div>
    </Modal>
  )
}
