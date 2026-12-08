import { supabase } from './supabase'
import { errMsg } from './admin'

/** يرسل الأصناف إلى شاشة المطبخ (يحتاج إنترنت). يرمي Error برسالة جاهزة للعرض. */
export async function sendTicketToKitchen({ branchId, ticketName, ticketId = null, items, source = 'pos', note = null }) {
  if (!navigator.onLine) throw new Error('الإرسال للمطبخ يحتاج اتصالًا بالإنترنت')
  const order = {
    id: crypto.randomUUID(), branch_id: branchId, ticket_name: ticketName, ticket_id: ticketId, source, note,
    items: items.map((i) => ({ product_id: i.product.id, quantity: i.quantity })),
  }
  const { error } = await supabase.rpc('send_to_kitchen', { p_order: order })
  if (error) throw new Error(/empty_order/.test(error.message) ? 'لا توجد أصناف صالحة للإرسال' : errMsg(error))
}
