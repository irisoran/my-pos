import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from '../store/useToast'

export function errMsg(e) {
  const m = e?.message || ''
  if (!navigator.onLine) return 'لوحة الإدارة تحتاج اتصالًا بالإنترنت'
  if (/plan_limit_products/.test(m)) return 'وصلت لحد الباقة المجانية (30 منتجًا). رقّ إلى برو للمتابعة'
  if (/plan_limit_customers/.test(m)) return 'الباقة المجانية تسمح بـ 20 زبونًا فقط. رقِّ إلى برو'
  if (/plan_limit_employees/.test(m)) return 'الباقة المجانية تسمح بكاشير واحد فقط. رقِّ إلى برو'
  if (/plan_limit_invoices/.test(m)) return 'بلغت حد الفواتير اليومي للباقة المجانية (25). رقِّ إلى برو'
  if (/plan_limit_branches/.test(m)) return 'الباقة المجانية تسمح بفرع واحد فقط. رقّ إلى برو لإضافة فروع'
  if (/cash_shifts_one_open/.test(m)) return 'يوجد صندوق مفتوح لهذا الفرع بالفعل'
  if (/shift_not_open/.test(m)) return 'هذا الصندوق مغلق بالفعل'
  if (/exceeds_balance/.test(m)) return 'المبلغ أكبر من الدين الحالي للزبون'
  if (/po_not_receivable/.test(m)) return 'لا يمكن استلام هذه الفاتورة (ربما استُلمت من قبل)'
  if (/po_locked/.test(m)) return 'فاتورة الشراء المستلمة لا يمكن تعديلها أو حذفها'
  if (/forbidden_branch/.test(m)) return 'هذا الإجراء خارج صلاحيات فرعك'
  if (e?.code === '42501' || /forbidden/.test(m)) return 'ليست لديك صلاحية، أو انتهت الجلسة (سجّل الخروج ثم ادخل مجددًا بـ PIN)'
  if (e?.code === '23505') return 'قيمة مكررة (الباركود أو الاسم أو الهاتف مستخدم من قبل)'
  if (e?.code === '23503') return 'لا يمكن الحذف: مرتبط ببيانات أخرى'
  if (/pin_already_used/.test(m)) return 'رمز PIN مستخدم لموظف آخر'
  if (/invalid_pin_format/.test(m)) return 'PIN يجب أن يكون من 4 إلى 6 أرقام'
  if (/invalid_quantity/.test(m)) return 'كمية الاسترداد غير صالحة'
  if (/pin_conflicts_login/.test(m)) return 'رمز الاسترداد يجب أن يختلف عن رموز دخول الموظفين'
  if (/invalid_amount/.test(m)) return 'أدخل مبلغًا صحيحًا'
  if (/not_refundable/.test(m)) return 'هذه الفاتورة لا يمكن استرجاعها'
  return m || 'حدث خطأ غير متوقع'
}

/** يرمي الخطأ إن وُجد ويرجع data */
export const must = ({ data, error }) => { if (error) throw error; return data }

/** ينفّذ عملية ويعرض toast؛ يرجع true عند النجاح */
export async function run(fn, okMsg) {
  try { await fn(); if (okMsg) toast(okMsg, 'success'); return true }
  catch (e) { toast(errMsg(e), 'error'); return false }
}

export function useLoad(fn, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null })
  const seq = useRef(0)
  const load = useCallback(async () => {
    const id = ++seq.current
    setState((s) => ({ ...s, loading: true, error: null }))
    try {
      const data = await fn()
      if (id === seq.current) setState({ data, loading: false, error: null })
    } catch (e) {
      if (id === seq.current) setState({ data: null, loading: false, error: errMsg(e) })
    }
  }, deps) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, [load])
  return { ...state, reload: load }
}

export const PERIODS = [['today', 'اليوم'], ['yesterday', 'أمس'], ['week', '7 أيام'], ['month', 'هذا الشهر'], ['custom', 'مخصص']]
export const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** يرجع [من، إلى) كـ ISO */
export function periodRange(key, from, to) {
  const day = 864e5
  const t0 = new Date(); t0.setHours(0, 0, 0, 0)
  let a, b
  if (key === 'today') { a = t0; b = new Date(+t0 + day) }
  else if (key === 'yesterday') { a = new Date(+t0 - day); b = t0 }
  else if (key === 'week') { a = new Date(+t0 - 6 * day); b = new Date(+t0 + day) }
  else if (key === 'month') { a = new Date(t0.getFullYear(), t0.getMonth(), 1); b = new Date(+t0 + day) }
  else { a = new Date(`${from}T00:00:00`); b = new Date(+new Date(`${to}T00:00:00`) + day) }
  return [a.toISOString(), b.toISOString()]
}

export const TYPE_LABELS = {
  stocktake: 'جرد', damage: 'تلف', receive: 'استلام بضاعة', transfer_in: 'تحويل وارد',
  transfer_out: 'تحويل صادر', sale: 'بيع', return: 'استرجاع', adjustment: 'تعديل',
}
export { PAY_LABELS } from './payments'
