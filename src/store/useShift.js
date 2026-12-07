import { create } from 'zustand'
import { get as idbGet, set as idbSet } from 'idb-keyval'
import { supabase, isNetworkError } from '../lib/supabase'

export const SHIFT_KEY = 'pending_shift_open' // فتح وردية تمّ دون إنترنت وينتظر الرفع
const cacheKey = (b) => `shift:${b}`

/** حالة وردية الصندوق للفرع الحالي: unknown | open | closed (البيع ممنوع ما لم تكن open) */
export const useShift = create((set, getS) => ({
  status: 'unknown',
  shift: null,
  branchId: null,

  load: async (branchId) => {
    if (getS().branchId !== branchId) set({ status: 'unknown', shift: null, branchId })
    const pending = await idbGet(SHIFT_KEY)
    if (pending && pending.branch_id === branchId) return set({ status: 'open', shift: { ...pending, local: true } })
    if (navigator.onLine) {
      const { data, error } = await supabase.from('cash_shifts').select('id,opened_at,opening_cash').eq('branch_id', branchId).eq('status', 'open').maybeSingle()
      if (!error) { await idbSet(cacheKey(branchId), data || null); return set({ status: data ? 'open' : 'closed', shift: data }) }
    }
    const cached = await idbGet(cacheKey(branchId))
    set({ status: cached ? 'open' : 'closed', shift: cached || null })
  },

  open: async (branchId, opening, employeeId) => {
    if (navigator.onLine) {
      const { error } = await supabase.rpc('open_shift', { p_branch: branchId, p_opening: opening, p_employee: employeeId })
      if (!error || /cash_shifts_one_open/.test(error.message)) return getS().load(branchId)
      if (!isNetworkError(error)) throw error
    }
    // دون إنترنت: نسجّل الافتتاح محليًا ويُرفع تلقائيًا بوقته الفعلي عند عودة الاتصال
    const p = { branch_id: branchId, opening_cash: opening, opened_at: new Date().toISOString(), employee_id: employeeId }
    await idbSet(SHIFT_KEY, p)
    set({ status: 'open', shift: { ...p, local: true } })
  },

  markClosed: async (branchId) => {
    await idbSet(cacheKey(branchId), null)
    set({ status: 'closed', shift: null })
  },
}))
