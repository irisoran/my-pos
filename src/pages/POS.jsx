import { useEffect, useMemo, useRef, useState } from 'react'
import { Search, ScanBarcode, X, Printer, RefreshCw, LogOut, ShoppingCart, LayoutDashboard, Landmark, UtensilsCrossed, ChefHat, ReceiptText, Coins, Wallet } from 'lucide-react'
import { useCatalog } from '../store/useCatalog'
import { useCart } from '../store/useCart'
import { useSession, ROLE_LABELS } from '../store/useSession'
import { useSync } from '../store/useSync'
import { useNav } from '../store/useNav'
import { useKiosk } from '../store/useKiosk'
import { startKitchenSync } from '../store/useKitchen'
import TicketsBar from '../components/TicketsBar'
import HeaderMenu from '../components/HeaderMenu'
import InvoicesModal from '../components/InvoicesModal'
import ExpensesPanel from '../components/ExpensesPanel'
import Debts from './admin/Debts'
import { supabase } from '../lib/supabase'
import { useTotals } from '../lib/useTotals'
import { logoutEmployee } from '../lib/auth'
import { beep, beepScan, beepWarn, beepError } from '../lib/beep'
import { money } from '../lib/format'
import { toast } from '../store/useToast'
import SyncBadge from '../components/SyncBadge'
import Cart from '../components/Cart'
import BarcodeScanner from '../components/BarcodeScanner'
import PaymentModal from '../components/PaymentModal'
import PrinterSettings from '../components/PrinterSettings'
import ShiftPanel from '../components/ShiftPanel'
import Modal from '../components/Modal'
import ShiftGate from '../components/ShiftGate'
import { useShift } from '../store/useShift'

export default function POS() {
  const { branch, employee, logout } = useSession()
  const { products, categories, inventory, recipes, settings, loaded, loading, fromCache, error, load } = useCatalog()
  const add = useCart((s) => s.add)
  const itemCount = useCart((s) => s.items.reduce((n, i) => n + i.quantity, 0))
  const lastSync = useSync((s) => s.lastSync)
  const totals = useTotals()
  const go = useNav((s) => s.go)
  const enterKiosk = useKiosk((s) => s.enter)
  const canAdmin = employee.role !== 'cashier' && !!employee.token

  const shiftStatus = useShift((s) => s.status)
  const loadShift = useShift((s) => s.load)
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('all')
  const [scanner, setScanner] = useState(false)
  const [paying, setPaying] = useState(false)
  const [printerOpen, setPrinterOpen] = useState(false)
  const [shiftOpen, setShiftOpen] = useState(false)
  const [invoicesOpen, setInvoicesOpen] = useState(false)
  const [expensesOpen, setExpensesOpen] = useState(false)
  const [debtsOpen, setDebtsOpen] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const searchRef = useRef(null)

  useEffect(() => { load(branch.id) }, [branch.id])
  useEffect(() => { loadShift(branch.id) }, [branch.id, lastSync])
  useEffect(() => { if (lastSync) load(branch.id) }, [lastSync]) // بعد رفع فواتير: حدّث المخزون من السيرفر

  // حالة المطبخ لحظيًا (ربط الطاولات بالطلبات الجاهزة + تنبيه عند الجاهزية)
  useEffect(() => startKitchenSync(branch.id), [branch.id])

  const sellable = useMemo(() => products.filter((p) => p.is_sellable), [products])
  const byBarcode = useMemo(() => new Map(sellable.filter((p) => p.barcode).map((p) => [p.barcode, p])), [sellable])

  const visible = useMemo(() => {
    const s = q.trim().toLowerCase()
    return sellable.filter((p) => (cat === 'all' || p.category_id === cat) && (!s || p.name.toLowerCase().includes(s) || (p.barcode || '').includes(s)))
  }, [sellable, q, cat])

  // الكمية المتاحة: للمركّب = أقل ما تسمح به المكوّنات
  const stockOf = (p) => {
    if (p.is_composite) {
      const rs = recipes.filter((r) => r.product_id === p.id)
      if (!rs.length) return null
      return Math.floor(Math.min(...rs.map((r) => (inventory[r.ingredient_id]?.quantity ?? 0) / r.quantity)))
    }
    if (!p.track_stock) return null
    return inventory[p.id]?.quantity ?? 0
  }

  // تنبيه صوتي: مسح ناجح = نقرة حادّة، نفاد المخزون = نغمتان، غير موجود = صوت غليظ
  const addProduct = (p, scanned = false) => {
    const st = stockOf(p)
    add(p)
    if (st !== null && st <= 0) { beepWarn(); toast(`نفد المخزون: ${p.name} (أُضيف رغم ذلك)`, 'error') }
    else if (scanned) beepScan()
    else beep(900, 40)
  }

  const onScan = (code) => {
    const p = byBarcode.get(code.trim())
    if (p) { addProduct(p, true); toast(`أُضيف: ${p.name}`, 'success') }
    else { beepError(); toast(`المنتج غير موجود: ${code}`, 'error') }
  }

  const onSearchKey = (e) => {
    if (e.key !== 'Enter') return
    const code = q.trim()
    const p = byBarcode.get(code)
    if (p) { addProduct(p, true); setQ('') } // قارئ باركود USB/بلوتوث يعمل كلوحة مفاتيح
    else if (visible.length === 1) { addProduct(visible[0]); setQ('') }
    else if (/^\d{6,}$/.test(code)) { beepError(); toast(`المنتج غير موجود: ${code}`, 'error'); setQ('') }
  }

  const doLogout = async () => { await logoutEmployee(employee.id); logout() }

  return (
    <div className="flex h-full flex-col md:flex-row">
      <section className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-2 border-b border-line bg-white px-3 py-2" style={{ paddingTop: 'max(0.5rem, env(safe-area-inset-top))' }}>
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold leading-tight">{branch.name}</p>
            <p className="truncate text-xs text-ink-soft">{employee.full_name} · {ROLE_LABELS[employee.role]}</p>
          </div>
          <SyncBadge />
          <button onClick={() => load(branch.id)} aria-label="تحديث البيانات" className="rounded-lg p-2 active:bg-paper"><RefreshCw size={20} className={loading ? 'animate-spin' : ''} /></button>
          <HeaderMenu items={[
            canAdmin && { key: 'admin', label: 'لوحة الإدارة', Icon: LayoutDashboard, onClick: () => go('admin'), tone: 'text-brand' },
            { key: 'shift', label: 'الصندوق اليومي', Icon: Landmark, onClick: () => setShiftOpen(true) },
            { key: 'inv', label: 'سجل الفواتير والاسترداد', Icon: ReceiptText, onClick: () => setInvoicesOpen(true) },
            { key: 'exp', label: 'المصاريف اليومية', Icon: Coins, onClick: () => setExpensesOpen(true) },
            { key: 'debts', label: 'دفتر الكريدي', Icon: Wallet, onClick: () => setDebtsOpen(true) },
            { key: 'kiosk', label: 'وضع الزبون (منيو ذاتي)', Icon: UtensilsCrossed, onClick: enterKiosk },
            { key: 'kds', label: 'شاشة المطبخ', Icon: ChefHat, href: '/kitchen' },
            { key: 'printer', label: 'إعدادات الطابعة', Icon: Printer, onClick: () => setPrinterOpen(true) },
          ]} />
          <button onClick={doLogout} aria-label="خروج" className="rounded-lg p-2 text-danger active:bg-paper"><LogOut size={20} /></button>
        </header>

        <TicketsBar onOpenCart={() => setCartOpen(true)} onCollect={() => setPaying(true)} />

        {fromCache && <p className="bg-amber-pos/20 px-3 py-1 text-center text-xs font-bold text-[#8A5A00]">تعمل على بيانات محفوظة — ستتحدّث عند عودة الاتصال</p>}

        <div className="flex gap-2 p-3">
          <div className="relative flex-1">
            <Search size={18} className="absolute start-3 top-1/2 -translate-y-1/2 text-ink-mute" />
            <input ref={searchRef} className="field ps-10 pe-10" placeholder="بحث بالاسم أو الباركود" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onSearchKey} />
            {q && <button onClick={() => { setQ(''); searchRef.current?.focus() }} aria-label="مسح" className="absolute end-3 top-1/2 -translate-y-1/2 text-ink-mute"><X size={18} /></button>}
          </div>
          <button onClick={() => setScanner(true)} className="btn-primary px-4" aria-label="مسح باركود"><ScanBarcode size={22} /></button>
        </div>

        <div className="flex gap-2 overflow-x-auto px-3 pb-2">
          {[{ id: 'all', name: 'الكل', color: '#14231F' }, ...categories].map((c) => (
            <button key={c.id} onClick={() => setCat(c.id)}
              className={`shrink-0 rounded-full border px-4 py-2 text-sm font-bold ${cat === c.id ? 'border-transparent text-white' : 'border-line bg-white text-ink-soft'}`}
              style={cat === c.id ? { background: c.color } : undefined}>{c.name}</button>
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-24 md:pb-3">
          {!loaded && loading && <p className="py-16 text-center text-ink-soft">جارٍ تحميل المنتجات…</p>}
          {error && <p className="m-4 rounded-xl bg-danger/10 p-4 text-center font-medium text-danger">{error}</p>}
          {loaded && visible.length === 0 && <p className="py-16 text-center text-ink-soft">لا توجد منتجات مطابقة</p>}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {visible.map((p) => {
              const stock = stockOf(p)
              const low = stock !== null && stock <= (inventory[p.id]?.low ?? 0)
              const color = categories.find((c) => c.id === p.category_id)?.color || '#8A9893'
              return (
                <button key={p.id} onClick={() => addProduct(p)} className="relative flex min-h-[104px] flex-col justify-between gap-1 overflow-hidden rounded-2xl border border-line bg-white p-3 text-start active:scale-[.97] active:bg-brand-soft">
                  <span className="absolute inset-y-0 start-0 z-10 w-1.5" style={{ background: color }} />
                  {p.image_url && <img src={p.image_url} alt="" loading="lazy" className="mb-2 h-20 w-full rounded-xl object-cover" />}
                  <span className="line-clamp-2 ps-1.5 font-bold leading-snug">{p.name}</span>
                  <span className="flex items-end justify-between ps-1.5">
                    <span className="font-bold text-brand">{money(p.price, settings.currency)}</span>
                    {stock !== null && <span className={`rounded-md px-1.5 py-0.5 text-xs font-bold ${stock <= 0 ? 'bg-danger/10 text-danger' : low ? 'bg-amber-pos/25 text-[#8A5A00]' : 'bg-paper text-ink-soft'}`}>{stock}</span>}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        <button onClick={() => setCartOpen(true)} className="sheet-pad fixed inset-x-3 bottom-3 z-30 flex items-center justify-between rounded-2xl bg-brand px-5 py-4 font-bold text-white shadow-lg md:hidden">
          <span className="flex items-center gap-2"><ShoppingCart size={22} /> السلة ({itemCount})</span>
          <span>{money(totals.total, settings.currency)}</span>
        </button>
      </section>

      <aside className={`${cartOpen ? 'flex' : 'hidden'} fixed inset-0 z-40 flex-col md:static md:z-auto md:flex md:w-[400px] md:shrink-0 md:border-s md:border-line`}>
        <Cart onCheckout={() => setPaying(true)} onCollapse={() => setCartOpen(false)} />
      </aside>

      {shiftStatus !== 'open' && <ShiftGate branch={branch} employee={employee} onLogout={doLogout} />}
      {scanner && <BarcodeScanner onScan={onScan} onClose={() => setScanner(false)} />}
      {paying && <PaymentModal onClose={() => { setPaying(false); setCartOpen(false) }} />}
      {shiftOpen && <Modal wide title="الصندوق اليومي" onClose={() => setShiftOpen(false)}><ShiftPanel branchId={branch.id} /></Modal>}
      {expensesOpen && <Modal wide title="المصاريف اليومية" onClose={() => setExpensesOpen(false)}><ExpensesPanel branchId={branch.id} /></Modal>}
      {debtsOpen && <Modal wide title="دفتر الكريدي" onClose={() => setDebtsOpen(false)}><Debts /></Modal>}
      {invoicesOpen && <InvoicesModal branch={branch} onClose={() => setInvoicesOpen(false)} />}
      {printerOpen && <PrinterSettings onClose={() => setPrinterOpen(false)} />}
    </div>
  )
}
