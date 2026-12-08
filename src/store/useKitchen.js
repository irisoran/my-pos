import { create } from 'zustand'
import { supabase } from '../lib/supabase'
import { toast } from './useToast'
import { beep } from '../lib/beep'

// أولوية العرض: new > preparing > ready (الطاولة "جاهزة" فقط إن كانت كل طلباتها جاهزة)
const rank = { new: 3, preparing: 2, ready: 1 }
const agg = (a, b) => (!a || rank[b] > rank[a] ? b : a)
const nameKey = (n) => (n || '').trim().toLowerCase()

export const useKitchen = create(() => ({ byId: {}, byName: {} }))

/** حالة المطبخ لسلة/طاولة: new | preparing | ready | null */
export const kitchenStatus = (state, t) => state.byId[t.ticketId] || state.byName[nameKey(t.ticketName)] || null

/** يتابع طلبات المطبخ للفرع لحظيًا ويُنبّه عند الجاهزية. يرجع دالة التنظيف. */
export function startKitchenSync(branchId) {
  let prev = new Map()
  let first = true
  const load = async () => {
    const { data, error } = await supabase.from('kitchen_orders').select('id,ticket_id,ticket_name,status')
      .eq('branch_id', branchId).in('status', ['new', 'preparing', 'ready'])
    if (error) return
    const byId = {}
    const byName = {}
    const cur = new Map()
    for (const o of data) {
      cur.set(o.id, o.status)
      if (o.ticket_id) byId[o.ticket_id] = agg(byId[o.ticket_id], o.status)
      byName[nameKey(o.ticket_name)] = agg(byName[nameKey(o.ticket_name)], o.status)
      if (!first && o.status === 'ready' && prev.get(o.id) && prev.get(o.id) !== 'ready') { toast(`جاهز: ${o.ticket_name} — حصّل الدفع`, 'success'); beep(988, 160) }
    }
    prev = cur
    first = false
    useKitchen.setState({ byId, byName })
  }
  load()
  const ch = supabase.channel(`pos-kitchen-${branchId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'kitchen_orders', filter: `branch_id=eq.${branchId}` }, load)
    .subscribe()
  const poll = setInterval(load, 30000)
  return () => { clearInterval(poll); supabase.removeChannel(ch) }
}

/** بعد الدفع: تُنهى طلبات هذه الطاولة في المطبخ حتى تُفرَّغ الشاشة */
export async function markTicketServed(ticketId, ticketName) {
  if (!navigator.onLine) return
  const open = ['new', 'preparing', 'ready']
  await supabase.from('kitchen_orders').update({ status: 'served' }).eq('ticket_id', ticketId).in('status', open)
  if (ticketName?.trim()) await supabase.from('kitchen_orders').update({ status: 'served' }).is('ticket_id', null).eq('ticket_name', ticketName.trim()).in('status', open)
}
