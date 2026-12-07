import { get, set } from 'idb-keyval'
import { supabase, isNetworkError } from './supabase'

async function digest(pin, salt) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${pin}`))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

const key = (branchId) => `offline_auth:${branchId}`

/** يرجع الموظف عند النجاح، أو null عند PIN خاطئ. يعمل أيضًا دون إنترنت للموظفين الذين سبق دخولهم على هذا الجهاز. */
export async function loginWithPin(branchId, pin) {
  if (navigator.onLine) {
    const { data, error } = await supabase.rpc('login_with_pin', { p_branch_id: branchId, p_pin: pin })
    if (!error) {
      if (!data) return null
      const list = ((await get(key(branchId))) || []).filter((e) => e.employee.id !== data.id)
      list.push({ employee: data, digest: await digest(pin, data.id) })
      await set(key(branchId), list)
      return data
    }
    if (!isNetworkError(error)) throw error
  }
  const list = (await get(key(branchId))) || []
  for (const entry of list) {
    if ((await digest(pin, entry.employee.id)) === entry.digest) return entry.employee
  }
  return null
}

export async function logoutEmployee(employeeId) {
  if (!navigator.onLine) return
  try { await supabase.rpc('logout_employee', { p_employee_id: employeeId }) } catch { /* لا يمنع الخروج */ }
}

/** بعد تغيير PIN: حدّث النسخة المحلية للدخول دون إنترنت (وإلا بقي الرمز القديم صالحًا محليًا) */
export async function updateOfflinePin(branchId, employee, pin) {
  const list = ((await get(key(branchId))) || []).filter((e) => e.employee.id !== employee.id)
  list.push({ employee: { ...employee, must_change_pin: false }, digest: await digest(pin, employee.id) })
  await set(key(branchId), list)
}
