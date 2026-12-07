import { useCallback, useEffect, useRef, useState } from 'react'
import { ChefHat, Volume2, VolumeX, WifiOff, ArrowRight, Flame, CheckCheck, BellRing } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { beep } from '../lib/beep'
import { toast } from '../store/useToast'
import { useSession } from '../store/useSession'
import { num } from '../lib/format'

const COLUMNS = [
  { key: 'new', title: 'جديد', tone: 'border-amber-pos bg-amber-pos/10', action: ['preparing', 'ابدأ التحضير', Flame] },
  { key: 'preparing', title: 'قيد التحضير', tone: 'border-brand bg-brand-soft/60', action: ['ready', 'جاهز', BellRing] },
  { key: 'ready', title: 'جاهز', tone: 'border-line bg-white', action: ['served', 'تم التسليم', CheckCheck] },
]

const ding = () => { beep(880, 140); setTimeout(() => beep(1175, 220), 170) }

/** شاشة المطبخ /kitchen — تتحدّث لحظيًا (Realtime) مع تنبيه صوتي للطلبات الجديدة */
export default function Kitchen() {
  const sessionBranch = useSession((s) => s.branch)
  const [branchId, setBranchId] = useState(() => localStorage.getItem('kds-branch') || sessionBranch?.id || '')
  const [branches, setBranches] = useState([])
  const [orders, setOrders] = useState([])
  const [sound, setSound] = useState(false)
  const [online, setOnline] = useState(navigator.onLine)
  const [, tick] = useState(0)
  const seen = useRef(new Set())
  const first = useRef(true)
  const soundRef = useRef(false)
  soundRef.current = sound

  useEffect(() => {
    supabase.from('branches').select('id,name').eq('is_active', true).order('name').then(({ data }) => setBranches(data || []))
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on); window.addEventListener('offline', off)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])

  const load = useCallback(async () => {
    if (!branchId) return
    const { data, error } = await supabase.from('kitchen_orders')
      .select('id,ticket_name,source,status,note,created_at,kitchen_order_items(product_name,quantity,note)')
      .eq('branch_id', branchId).in('status', ['new', 'preparing', 'ready']).order('created_at')
    if (error) return
    let fresh = 0
    for (const o of data) if (!seen.current.has(o.id)) { seen.current.add(o.id); if (!first.current && o.status === 'new') fresh++ }
    first.current = false
    if (fresh && soundRef.current) { ding(); if (navigator.vibrate) navigator.vibrate([200, 100, 200]) }
    setOrders(data)
  }, [branchId])

  useEffect(() => {
    if (!branchId) return undefined
    first.current = true; seen.current = new Set()
    load()
    let t
    const ch = supabase.channel(`kds-${branchId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'kitchen_orders', filter: `branch_id=eq.${branchId}` }, () => { clearTimeout(t); t = setTimeout(load, 250) })
      .subscribe()
    const poll = setInterval(load, 20000)     // احتياط إن انقطع البث
    const clock = setInterval(() => tick((n) => n + 1), 30000)
    return () => { clearTimeout(t); clearInterval(poll); clearInterval(clock); supabase.removeChannel(ch) }
  }, [branchId, load])

  const move = async (o, status) => {
    setOrders((list) => list.map((x) => (x.id === o.id ? { ...x, status } : x)).filter((x) => x.status !== 'served'))
    const { error } = await supabase.from('kitchen_orders').update({ status }).eq('id', o.id)
    if (error) { toast('تعذّر تحديث الحالة', 'error'); load() }
  }

  if (!branchId) {
    return (
      <div className="mx-auto flex h-full max-w-sm flex-col justify-center gap-3 p-6">
        <h1 className="flex items-center gap-2 text-2xl font-bold"><ChefHat /> شاشة المطبخ</h1>
        <p className="text-ink-soft">اختر الفرع الذي تعرض طلباته</p>
        {branches.map((b) => (
          <button key={b.id} className="btn-ghost justify-start py-4 text-lg" onClick={() => { localStorage.setItem('kds-branch', b.id); setBranchId(b.id) }}>{b.name}</button>
        ))}
      </div>
    )
  }

  const mins = (o) => Math.floor((Date.now() - new Date(o.created_at).getTime()) / 60000)
  return (
    <div className="flex h-full flex-col bg-ink text-white">
      <header className="flex items-center gap-3 bg-ink px-4 py-3" style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}>
        <a href="/" className="rounded-lg p-2 active:bg-white/10" aria-label="الكاشير"><ArrowRight /></a>
        <h1 className="flex flex-1 items-center gap-2 text-lg font-bold"><ChefHat /> المطبخ · {branches.find((b) => b.id === branchId)?.name || ''}</h1>
        {!online && <span className="flex items-center gap-1 rounded-full bg-danger px-3 py-1 text-xs font-bold"><WifiOff size={14} /> غير متصل</span>}
        <button onClick={() => { const v = !sound; setSound(v); if (v) ding() }} className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-bold ${sound ? 'bg-brand' : 'bg-white/15'}`}>
          {sound ? <Volume2 size={18} /> : <VolumeX size={18} />} {sound ? 'الصوت مفعّل' : 'تفعيل الصوت'}
        </button>
        <button onClick={() => { localStorage.removeItem('kds-branch'); setBranchId('') }} className="rounded-xl bg-white/15 px-3 py-2 text-sm font-bold">تغيير الفرع</button>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto p-3 md:grid-cols-3">
        {COLUMNS.map((col) => {
          const list = orders.filter((o) => o.status === col.key)
          const [next, label, Icon] = col.action
          return (
            <section key={col.key} className="min-h-0 md:overflow-y-auto">
              <h2 className="mb-2 flex items-center justify-between px-1 text-lg font-bold">{col.title}<span className="rounded-full bg-white/15 px-2.5 text-sm">{list.length}</span></h2>
              <div className="space-y-3">
                {list.map((o) => (
                  <article key={o.id} className={`rounded-2xl border-2 p-3 text-ink ${col.tone}`}>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <p className="text-lg font-bold">{o.ticket_name}{o.source === 'customer' && <span className="ms-2 rounded bg-ink px-1.5 py-0.5 text-[10px] text-white">من الزبون</span>}</p>
                      <span className={`text-sm font-bold ${mins(o) >= 10 ? 'text-danger' : 'text-ink-soft'}`}>{mins(o)} د</span>
                    </div>
                    <ul className="mb-3 space-y-1">
                      {o.kitchen_order_items.map((i, k) => <li key={k} className="flex justify-between text-base"><span>{i.product_name}{i.note ? ` (${i.note})` : ''}</span><b>× {num(i.quantity)}</b></li>)}
                    </ul>
                    {o.note && <p className="mb-2 rounded-lg bg-white/70 px-2 py-1 text-sm">📝 {o.note}</p>}
                    <button onClick={() => move(o, next)} className="btn-primary w-full py-3"><Icon size={18} /> {label}</button>
                  </article>
                ))}
                {list.length === 0 && <p className="py-10 text-center text-white/40">—</p>}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
