import { FREE_LIMITS } from './config'

/** row = صف settings (plan, plan_expires_at) */
export const isProRow = (row) =>
  !!row && row.plan === 'pro' && (!row.plan_expires_at || new Date(row.plan_expires_at) > new Date())

export const atLimit = (row, key, count) => !isProRow(row) && count >= FREE_LIMITS[key]
