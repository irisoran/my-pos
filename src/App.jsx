import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import { useSession } from './store/useSession'
import { startSyncEngine } from './store/useSync'
import DeviceSetup from './pages/DeviceSetup'
import BranchLogin from './pages/BranchLogin'
import POS from './pages/POS'
import AdminApp from './pages/admin/AdminApp'
import Privacy from './pages/Privacy'
import ChangePin from './pages/ChangePin'
import Kitchen from './pages/Kitchen'
import CustomerMenu from './pages/CustomerMenu'
import { useKiosk } from './store/useKiosk'
import AppBanners from './components/AppBanners'
import { useNav } from './store/useNav'
import Toaster from './components/Toaster'

/**
 * تدفق الشاشات:  تفعيل الجهاز (مرة واحدة) → اختيار الفرع → PIN الموظف → الكاشير
 * في المرحلة 2 سنستبدل هذا بـ react-router مع لوحة الإدارة.
 */
function MainApp() {
  const [ready, setReady] = useState(false)
  // علم محلي: يبقي الجهاز "مفعّلًا" حتى لو انتهت صلاحية الـ JWT أثناء انقطاع الإنترنت
  const [activated, setActivated] = useState(() => localStorage.getItem('pos-device') === '1')
  const { branch, employee } = useSession()
  const view = useNav((s) => s.view)
  const kiosk = useKiosk((s) => s.active)
  const isKitchen = window.location.pathname.replace(/\/+$/, '') === '/kitchen'

  useEffect(() => {
    const apply = (session, event) => {
      if (session) { localStorage.setItem('pos-device', '1'); setActivated(true) }
      else if (event === 'SIGNED_OUT') { localStorage.removeItem('pos-device'); setActivated(false) }
    }
    supabase.auth.getSession().then(({ data }) => { apply(data.session); setReady(true) })
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => apply(session, event))
    startSyncEngine()
    return () => sub.subscription.unsubscribe()
  }, [])

  let screen
  if (!ready) screen = <div className="flex h-full items-center justify-center text-ink-soft">…</div>
  else if (!activated) screen = <DeviceSetup />
  else if (isKitchen) screen = <Kitchen />
  else if (!branch || !employee) screen = <BranchLogin />
  else if (employee.must_change_pin) screen = <ChangePin />
  else if (kiosk) screen = <CustomerMenu />
  else if (view === 'admin' && employee.role !== 'cashier') screen = <AdminApp />
  else screen = <POS />

  return (
    <>
      <div className="flex h-full flex-col">
        {ready && activated && !isKitchen && !kiosk && employee && <AppBanners />}
        <div className="min-h-0 flex-1">{screen}</div>
      </div>
      <Toaster />
    </>
  )
}

export default function App() {
  // صفحة عامة لا تحتاج تسجيل دخول (مطلوبة لمتجر Google Play)
  const isPrivacy = window.location.pathname.replace(/\/+$/, '') === '/privacy'
  return isPrivacy ? <Privacy /> : <MainApp />
}
