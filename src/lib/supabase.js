import { createClient } from '@supabase/supabase-js'
import { useSession } from '../store/useSession'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !key) console.error('متغيرات VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY غير مضبوطة (انسخ .env.example إلى .env)')

// نرسل رمز جلسة الموظف في ترويسة x-pos-token؛ سياسات RLS والدوال تقرأه لمعرفة الدور
const fetchWithToken = (input, init = {}) => {
  const token = useSession.getState().employee?.token
  const headers = new Headers(init.headers)
  if (token) headers.set('x-pos-token', token)
  return fetch(input, { ...init, headers })
}

export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true },
  global: { fetch: fetchWithToken },
})

/** يجلب كل صفوف جدول على دفعات (الحد الافتراضي 1000 صف لكل طلب) */
export async function fetchAll(buildQuery, pageSize = 1000) {
  const rows = []
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await buildQuery().range(from, from + pageSize - 1)
    if (error) throw error
    rows.push(...data)
    if (data.length < pageSize) break
  }
  return rows
}

export const isNetworkError = (e) =>
  !!e && (e.status === 0 || (!e.code && /fetch|network|load failed/i.test(e.message || '')) || e.code === 'PGRST301')
