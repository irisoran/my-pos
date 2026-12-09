import { useEffect, useState } from 'react'
import { ArrowRight, BarChart3, Package, Boxes, Users, Settings as Cog, Landmark, Truck, Wallet, Crown, Coins, ShieldCheck } from 'lucide-react'
import { useSession, ROLE_LABELS } from '../../store/useSession'
import { useNav } from '../../store/useNav'
import { useCatalog } from '../../store/useCatalog'
import { isProRow } from '../../lib/plan'
import SyncBadge from '../../components/SyncBadge'
import Reports from './Reports'
import Products from './Products'
import Inventory from './Inventory'
import Employees from './Employees'
import Settings from './Settings'
import CashShifts from './CashShifts'
import Debts from './Debts'
import Purchases from './Purchases'
import Owner from './Owner'
import Expenses from './Expenses'
import RefundPin from './RefundPin'
import { supabase } from '../../lib/supabase'
import { OWNER_EMAIL } from '../../lib/config'

// المدير العام: كل التبويبات — مدير الفرع: بدون الموظفين والإعدادات (والخادم يفرض ذلك أيضًا)
const TABS = [
  { key: 'reports', label: 'التقارير', Icon: BarChart3, C: Reports, gmOnly: false },
  { key: 'cash', label: 'الصندوق (Z)', Icon: Landmark, C: CashShifts, gmOnly: false },
  { key: 'expenses', label: 'المصاريف', Icon: Coins, C: Expenses, gmOnly: false },
  { key: 'debts', label: 'دفتر الكريدي', Icon: Wallet, C: Debts, gmOnly: false },
  { key: 'products', label: 'المنتجات', Icon: Package, C: Products, gmOnly: false },
  { key: 'inventory', label: 'المخزون', Icon: Boxes, C: Inventory, gmOnly: false },
  { key: 'purchases', label: 'الموردون والمشتريات', Icon: Truck, C: Purchases, gmOnly: false },
  { key: 'refundpin', label: 'رمز الاسترداد', Icon: ShieldCheck, C: RefundPin, gmOnly: false },
  { key: 'employees', label: 'الموظفون', Icon: Users, C: Employees, gmOnly: true },
  { key: 'settings', label: 'الإعدادات والفروع', Icon: Cog, C: Settings, gmOnly: true },
  { key: 'owner', label: 'لوحة المالك', Icon: Crown, C: Owner, gmOnly: true, ownerOnly: true },
]

export default function AdminApp() {
  const { employee, branch } = useSession()
  const go = useNav((s) => s.go)
  const isGM = employee.role === 'general_manager'
  const pro = useCatalog((s) => isProRow(s.settings))
  const [email, setEmail] = useState('')
  useEffect(() => { supabase.auth.getSession().then(({ data }) => setEmail((data.session?.user.email || '').toLowerCase())) }, [])
  const tabs = TABS.filter((t) => (isGM || !t.gmOnly) && (!t.ownerOnly || email === OWNER_EMAIL))
  const [tab, setTab] = useState('reports')
  const Current = (tabs.find((t) => t.key === tab) || tabs[0]).C

  return (
    <div className="flex h-full flex-col md:flex-row">
      <nav className="shrink-0 border-b border-line bg-white md:w-60 md:border-b-0 md:border-e">
        <div className="flex items-center gap-2 px-3 py-2" style={{ paddingTop: 'max(0.5rem, env(safe-area-inset-top))' }}>
          <button onClick={() => go('pos')} className="flex items-center gap-1 rounded-xl bg-brand px-3 py-2 text-sm font-bold text-white"><ArrowRight size={16} /> الكاشير</button>
          <div className="min-w-0 flex-1 text-sm">
            <p className="truncate font-bold">{employee.full_name}</p>
            <p className="truncate text-xs text-ink-soft">{ROLE_LABELS[employee.role]} · {branch?.name} · <b className={pro ? 'text-brand' : 'text-[#8A5A00]'}>{pro ? 'برو' : 'مجاني'}</b></p>
          </div>
          <SyncBadge />
        </div>
        <ul className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col md:px-3 md:pt-2">
          {tabs.map(({ key, label, Icon }) => (
            <li key={key} className="shrink-0">
              <button onClick={() => setTab(key)} className={`flex w-full items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-bold ${tab === key ? 'bg-brand-soft text-brand-dark' : 'text-ink-soft active:bg-paper'}`}>
                <Icon size={18} /> {label}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto p-3 md:p-5"><Current /></main>
    </div>
  )
}
