import { get, set } from 'idb-keyval'
import { supabase } from './supabase'
import { getPending } from './sync'

const dayKey = () => new Date().toLocaleDateString('en-CA')

/** عدد فواتير اليوم (المرفوعة + المحلية المعلّقة) لتطبيق حد الباقة المجانية */
export async function invoicesToday() {
  const start = new Date(); start.setHours(0, 0, 0, 0)
  const pending = (await getPending()).filter((s) => new Date(s.created_at) >= start).length
  if (navigator.onLine) {
    const { count, error } = await supabase.from('sales').select('id', { count: 'exact', head: true }).gte('created_at', start.toISOString())
    if (!error) { await set('inv_count', { day: dayKey(), count: count || 0 }); return (count || 0) + pending }
  }
  const c = await get('inv_count')
  return (c && c.day === dayKey() ? c.count : 0) + pending
}
