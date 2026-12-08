import { useState } from 'react'
import { Copy, Send, MessageCircle, Square, Search } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useLoad, run, must } from '../../lib/admin'
import { toast } from '../../store/useToast'
import { dateTime, num } from '../../lib/format'
import { Field, Segmented, Stat, Loading, ErrorBox, Empty, Badge } from '../../components/admin/ui'

const copy = async (text) => {
  try { await navigator.clipboard.writeText(text); toast('تم النسخ ✓', 'success') } catch { toast('تعذّر النسخ، انسخ يدويًا', 'error') }
}

/** لوحة المالك (Super Admin): كل دالة تتحقق في الخادم أن الحساب هو المالك */
export default function Owner() {
  const [tab, setTab] = useState('stats')
  return (
    <div className="mx-auto max-w-3xl">
      <Segmented className="mb-3" value={tab} onChange={setTab} options={[['stats', 'الإحصائيات'], ['codes', 'أكواد التفعيل'], ['stores', 'المتاجر'], ['bc', 'إشعار عام']]} />
      {tab === 'stats' && <Stats />}
      {tab === 'codes' && <Codes />}
      {tab === 'stores' && <Stores />}
      {tab === 'bc' && <Broadcast />}
    </div>
  )
}

function Stats() {
  const { data, loading, error, reload } = useLoad(async () => must(await supabase.rpc('owner_stats')))
  if (loading && !data) return <Loading />
  if (error) return <ErrorBox message={error} onRetry={reload} />
  const items = [
    ['إجمالي المتاجر', data.stores], ['مشتركون (برو فعّال)', data.active_pro], ['منتهي الاشتراك', data.expired],
    ['مجانية', data.free], ['ينتهي خلال 7 أيام', data.expiring_7d], ['متاجر جديدة (7 أيام)', data.new_7d],
    ['الأكواد المولّدة', data.codes_total], ['الأكواد المستعملة', data.codes_used], ['فواتير اليوم (كل المتاجر)', data.sales_today],
  ]
  return <div className="grid grid-cols-2 gap-2 md:grid-cols-3">{items.map(([l, v]) => <Stat key={l} label={l} value={num(v)} />)}</div>
}

function Codes() {
  const [days, setDays] = useState('30')
  const [count, setCount] = useState('1')
  const [note, setNote] = useState('')
  const [fresh, setFresh] = useState([])
  const [busy, setBusy] = useState(false)
  const list = useLoad(async () => must(await supabase.rpc('owner_list_codes', { p_limit: 100 })))

  const generate = async () => {
    setBusy(true)
    const ok = await run(async () => setFresh(must(await supabase.rpc('owner_generate_codes', { p_days: Number(days), p_count: Number(count), p_note: note || null }))), 'تم توليد الأكواد')
    setBusy(false)
    if (ok) list.reload()
  }
  const share = (c, d) => window.open(`https://wa.me/?text=${encodeURIComponent(`كود تفعيل نقطة البيع (${d} يومًا):\n${c}\nأدخله في: ترقية ← عندي كود تفعيل`)}`, '_blank', 'noopener')

  return (
    <div className="space-y-4">
      <section className="space-y-3 rounded-2xl border border-line bg-white p-4">
        <Field label="المدة"><Segmented value={days} onChange={setDays} options={[['30', '30 يومًا'], ['90', '90'], ['180', '180'], ['365', '365']]} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="العدد"><Segmented value={count} onChange={setCount} options={[['1', '1'], ['5', '5'], ['10', '10']]} /></Field>
          <Field label="ملاحظة (اسم الزبون)"><input className="field" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        </div>
        <button className="btn-primary w-full" disabled={busy} onClick={generate}>{busy ? '…' : 'توليد الأكواد'}</button>
      </section>

      {fresh.length > 0 && (
        <section className="space-y-2 rounded-2xl border-2 border-brand bg-brand-soft p-4">
          <div className="flex items-center justify-between"><p className="font-bold">الأكواد الجديدة (انسخها الآن)</p>
            <button className="flex items-center gap-1 text-sm font-bold text-brand-dark" onClick={() => copy(fresh.map((f) => f.code).join('\n'))}><Copy size={15} /> نسخ الكل</button></div>
          {fresh.map((f) => (
            <div key={f.code} className="flex items-center gap-2 rounded-xl bg-white p-2">
              <span dir="ltr" className="flex-1 text-center font-mono font-bold tracking-wider">{f.code}</span>
              <Badge>{f.days} يوم</Badge>
              <button onClick={() => copy(f.code)} aria-label="نسخ" className="rounded-lg bg-paper p-2"><Copy size={16} /></button>
              <button onClick={() => share(f.code, f.days)} aria-label="واتساب" className="rounded-lg bg-[#25D366] p-2 text-white"><MessageCircle size={16} /></button>
            </div>
          ))}
        </section>
      )}

      <section>
        <p className="mb-2 font-bold">آخر الأكواد</p>
        {list.loading && !list.data && <Loading />}
        {list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
          {(list.data || []).map((c) => (
            <li key={c.code} className="flex items-center gap-2 px-3 py-2.5">
              <span className="min-w-0 flex-1">
                <span dir="ltr" className="block text-start font-mono text-sm font-bold">{c.code}</span>
                <span className="text-xs text-ink-soft">{c.days} يوم · {dateTime(c.created_at)}{c.note ? ` · ${c.note}` : ''}{c.is_used ? ` · استُعمل: ${c.store || '—'}` : ''}</span>
              </span>
              {c.is_used ? <Badge tone="bg-danger/10 text-danger">مستعمل</Badge> : <><Badge tone="bg-brand-soft text-brand-dark">متاح</Badge>
                <button onClick={() => copy(c.code)} aria-label="نسخ" className="rounded-lg bg-paper p-2"><Copy size={15} /></button></>}
            </li>
          ))}
          {list.data?.length === 0 && <li><Empty>لا توجد أكواد بعد</Empty></li>}
        </ul>
      </section>
    </div>
  )
}

function Stores() {
  const [q, setQ] = useState('')
  const { data, loading, error, reload } = useLoad(async () => must(await supabase.rpc('owner_list_stores', { p_limit: 200 })))
  if (loading && !data) return <Loading />
  if (error) return <ErrorBox message={error} onRetry={reload} />
  const s = q.trim().toLowerCase()
  const rows = data.filter((r) => !s || (r.store || '').toLowerCase().includes(s) || (r.email || '').toLowerCase().includes(s))
  const state = (r) => (r.plan !== 'pro' ? ['مجاني', 'bg-paper text-ink-soft'] : !r.expires || new Date(r.expires) > new Date() ? ['برو', 'bg-brand-soft text-brand-dark'] : ['منتهٍ', 'bg-danger/10 text-danger'])
  return (
    <>
      <div className="relative mb-3"><Search size={18} className="absolute start-3 top-1/2 -translate-y-1/2 text-ink-mute" /><input className="field ps-10" placeholder="بحث بالاسم أو البريد" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
        {rows.map((r, i) => {
          const [label, tone] = state(r)
          return (
            <li key={i} className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="min-w-0"><span className="block truncate font-bold">{r.store}</span><span dir="ltr" className="block truncate text-start text-xs text-ink-soft">{r.email}</span>
                <span className="text-xs text-ink-mute">سجّل: {dateTime(r.created).split(' ')[0]}{r.expires ? ` · ينتهي: ${dateTime(r.expires).split(' ')[0]}` : ''}</span></span>
              <Badge tone={tone}>{label}</Badge>
            </li>
          )
        })}
        {rows.length === 0 && <li><Empty>لا توجد نتائج</Empty></li>}
      </ul>
    </>
  )
}

function Broadcast() {
  const [message, setMessage] = useState('')
  const [kind, setKind] = useState('info')
  const [hours, setHours] = useState('72')
  const [busy, setBusy] = useState(false)
  const { data, reload } = useLoad(async () => must(await supabase.from('broadcasts').select('id,message,kind,expires_at,created_at').order('created_at', { ascending: false }).limit(20)))

  const send = async () => {
    setBusy(true)
    const ok = await run(async () => must(await supabase.rpc('owner_broadcast', { p_message: message, p_kind: kind, p_hours: Number(hours) })), 'أُرسل الإشعار للتجار')
    setBusy(false)
    if (ok) { setMessage(''); reload() }
  }
  const stop = async (id) => { if (await run(async () => must(await supabase.rpc('owner_stop_broadcast', { p_id: id })), 'تم الإيقاف')) reload() }

  return (
    <div className="space-y-4">
      <section className="space-y-3 rounded-2xl border border-line bg-white p-4">
        <Field label="نص الإشعار (يظهر أعلى التطبيق لكل التجار)"><textarea rows={3} className="field" value={message} onChange={(e) => setMessage(e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="النوع"><Segmented value={kind} onChange={setKind} options={[['info', 'معلومة'], ['warn', 'تنبيه']]} /></Field>
          <Field label="المدة"><Segmented value={hours} onChange={setHours} options={[['24', 'يوم'], ['72', '3 أيام'], ['168', 'أسبوع']]} /></Field>
        </div>
        <button className="btn-primary w-full" disabled={busy || message.trim().length < 3} onClick={send}><Send size={18} /> {busy ? '…' : 'إرسال للجميع'}</button>
      </section>
      <section>
        <p className="mb-2 font-bold">الإشعارات النشطة</p>
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
          {(data || []).map((b) => (
            <li key={b.id} className="flex items-center gap-2 px-3 py-2.5">
              <span className="min-w-0 flex-1"><span className="block text-sm">{b.message}</span><span className="text-xs text-ink-mute">{b.kind === 'warn' ? 'تنبيه' : 'معلومة'} · ينتهي {b.expires_at ? dateTime(b.expires_at) : '—'}</span></span>
              <button onClick={() => stop(b.id)} className="flex items-center gap-1 rounded-lg bg-danger/10 px-3 py-1.5 text-sm font-bold text-danger"><Square size={13} /> إيقاف</button>
            </li>
          ))}
          {data?.length === 0 && <li><Empty>لا توجد إشعارات نشطة</Empty></li>}
        </ul>
      </section>
    </div>
  )
}
