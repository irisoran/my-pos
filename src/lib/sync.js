import { get, set } from 'idb-keyval'
import { supabase, isNetworkError } from './supabase'

const KEY = 'pending_sales'

export const getPending = async () => (await get(KEY)) || []

export async function queueSale(sale) {
  const q = await getPending()
  q.push(sale)
  await set(KEY, q)
}

let running = false

/**
 * يرسل الفواتير المحلية بالترتيب إلى Supabase.
 * - نجاح (أو فاتورة مكررة): تُحذف من الطابور.
 * - خطأ شبكة/انتهاء جلسة: نتوقف ونحتفظ بالباقي لمحاولة لاحقة.
 * - خطأ منطقي (مثلاً منتج محذوف): نعلّمها _failed مع رسالة الخطأ ولا نفقدها.
 */
export async function syncPending() {
  if (running || !navigator.onLine) return { synced: 0, failed: 0 }
  running = true
  let synced = 0
  let failed = 0
  try {
    const queue = await getPending()
    const remaining = []
    let stop = false
    for (const sale of queue) {
      if (stop || sale._failed) {
        remaining.push(sale)
        if (sale._failed) failed++
        continue
      }
      const { error } = await supabase.rpc('create_sale', { p_sale: sale })
      if (!error) { synced++; continue }
      if (isNetworkError(error)) { stop = true; remaining.push(sale); continue }
      failed++
      remaining.push({ ...sale, _failed: true, _error: error.message })
    }
    await set(KEY, remaining)
  } finally {
    running = false
  }
  return { synced, failed }
}

/** يرفع كل الفواتير المعلّقة أو يرمي خطأ يشرح السبب (يُستعمل قبل إغلاق الصندوق) */
export async function ensureSynced() {
  if (!navigator.onLine) throw new Error('اتصل بالإنترنت أولًا: يجب رفع كل الفواتير المحلية قبل إغلاق الصندوق')
  await syncPending()
  const left = await getPending()
  if (left.some((s) => s._failed)) throw new Error('توجد فواتير رفضها الخادم، راجع المشرف قبل الإغلاق')
  if (left.length) throw new Error('تعذّر رفع كل الفواتير المحلية، حاول مجددًا بعد قليل')
}
