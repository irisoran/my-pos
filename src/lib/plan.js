import { FREE_LIMITS } from './config'
import { useCatalog } from '../store/useCatalog'

/** row = صف settings (plan, plan_expires_at) */
export const isProRow = (row) =>
  !!row && row.plan === 'pro' && (!row.plan_expires_at || new Date(row.plan_expires_at) > new Date())

export const atLimit = (row, key, count) => !isProRow(row) && count >= FREE_LIMITS[key]

/** عدد الأيام المتبقية للاشتراك (null = دائم/لا يوجد) */
export const daysLeft = (row) => {
  if (!row || row.plan !== 'pro' || !row.plan_expires_at) return null
  return Math.ceil((new Date(row.plan_expires_at) - Date.now()) / 864e5)
}

export const usePro = () => useCatalog((s) => isProRow(s.settings))
