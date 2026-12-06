import { useEffect, useState } from 'react'
import { Plus, Building2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useLoad, run, must } from '../../lib/admin'
import Modal from '../../components/Modal'
import { Field, Toggle, Loading, ErrorBox, Badge } from '../../components/admin/ui'

export default function Settings() {
  const { data, loading, error, reload } = useLoad(async () => {
    const [settings, branches] = await Promise.all([
      supabase.from('settings').select('*').eq('id', 1).single().then(must),
      supabase.from('branches').select('*').order('name').then(must),
    ])
    return { settings, branches }
  })
  const [f, setF] = useState(null)
  const [busy, setBusy] = useState(false)
  const [branch, setBranch] = useState(null)
  useEffect(() => { if (data) setF({ ...data.settings }) }, [data])
  if (loading && !data) return <Loading />
  if (error) return <ErrorBox message={error} onRetry={reload} />
  if (!f) return null
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))
  const n = (k) => <input className="field" inputMode="decimal" value={f[k]} onChange={(e) => set(k, e.target.value.replace(/[^\d.]/g, ''))} />

  const save = async () => {
    setBusy(true)
    const ok = await run(async () => must(await supabase.from('settings').update({
      store_name: f.store_name, currency: f.currency, receipt_footer: f.receipt_footer, prices_include_tax: f.prices_include_tax,
      tax_rate: Number(f.tax_rate) || 0, points_per_currency: Number(f.points_per_currency) || 0, point_value: Number(f.point_value) || 0,
    }).eq('id', 1)), 'تم حفظ الإعدادات')
    setBusy(false)
    if (ok) reload()
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <section className="space-y-3 rounded-2xl border border-line bg-white p-4">
        <h2 className="font-bold">إعدادات المتجر</h2>
        <Field label="اسم المتجر (يظهر في الإيصال)"><input className="field" value={f.store_name} onChange={(e) => set('store_name', e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="العملة"><input className="field" value={f.currency} onChange={(e) => set('currency', e.target.value)} /></Field>
          <Field label="نسبة الضريبة %">{n('tax_rate')}</Field>
        </div>
        <Toggle label="الأسعار تشمل الضريبة" checked={f.prices_include_tax} onChange={(v) => set('prices_include_tax', v)} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="نقطة لكل (مبلغ)" hint="0 = تعطيل الولاء">{n('points_per_currency')}</Field>
          <Field label="قيمة النقطة عند الاستبدال">{n('point_value')}</Field>
        </div>
        <Field label="نص أسفل الإيصال"><input className="field" value={f.receipt_footer} onChange={(e) => set('receipt_footer', e.target.value)} /></Field>
        <button className="btn-primary w-full" disabled={busy} onClick={save}>{busy ? '…' : 'حفظ الإعدادات'}</button>
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between"><h2 className="font-bold">الفروع والمستودعات</h2><button className="btn-primary px-3 py-2" onClick={() => setBranch({ name: '', address: '', phone: '', is_warehouse: false, is_active: true })}><Plus size={18} /> فرع</button></div>
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
          {data.branches.map((b) => (
            <li key={b.id}>
              <button onClick={() => setBranch({ ...b, address: b.address || '', phone: b.phone || '' })} className="flex w-full items-center gap-3 px-4 py-3 text-start active:bg-paper">
                <Building2 className="text-brand" size={20} />
                <span className="flex-1"><span className="block font-bold">{b.name}</span><span className="text-xs text-ink-soft">{b.address || '—'}</span></span>
                {b.is_warehouse && <Badge>مستودع</Badge>}{!b.is_active && <Badge tone="bg-danger/10 text-danger">معطّل</Badge>}
              </button>
            </li>
          ))}
        </ul>
      </section>
      {branch && <BranchForm initial={branch} onClose={() => setBranch(null)} onSaved={() => { setBranch(null); reload() }} />}
    </div>
  )
}

function BranchForm({ initial, onClose, onSaved }) {
  const [f, setF] = useState(initial)
  const [busy, setBusy] = useState(false)
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))
  const save = async () => {
    if (!f.name.trim()) return run(async () => { throw new Error('أدخل اسم الفرع') })
    setBusy(true)
    const row = { name: f.name.trim(), address: f.address || null, phone: f.phone || null, is_warehouse: f.is_warehouse, is_active: f.is_active }
    const ok = await run(async () => {
      if (f.id) must(await supabase.from('branches').update(row).eq('id', f.id))
      else must(await supabase.from('branches').insert(row))
    }, 'تم الحفظ')
    setBusy(false)
    if (ok) onSaved()
  }
  return (
    <Modal title={f.id ? 'تعديل فرع' : 'فرع جديد'} onClose={onClose} footer={<div className="flex gap-2 pb-2"><button className="btn-ghost flex-1" onClick={onClose}>إلغاء</button><button className="btn-primary flex-[2]" disabled={busy} onClick={save}>{busy ? '…' : 'حفظ'}</button></div>}>
      <div className="space-y-3 pb-3">
        <Field label="الاسم"><input className="field" value={f.name} onChange={(e) => set('name', e.target.value)} /></Field>
        <Field label="العنوان"><input className="field" value={f.address} onChange={(e) => set('address', e.target.value)} /></Field>
        <Field label="الهاتف"><input className="field" dir="ltr" value={f.phone} onChange={(e) => set('phone', e.target.value)} /></Field>
        <Toggle label="مستودع (لا يبيع مباشرة)" checked={f.is_warehouse} onChange={(v) => set('is_warehouse', v)} />
        <Toggle label="نشط" checked={f.is_active} onChange={(v) => set('is_active', v)} />
      </div>
    </Modal>
  )
}
