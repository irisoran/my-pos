import { create } from 'zustand'
import { DEFAULT_SETTINGS, fetchCatalog, loadCachedCatalog, saveCatalog } from '../lib/catalog'
import { syncPending } from '../lib/sync'

const EMPTY = { categories: [], products: [], recipes: [], customers: [], inventory: {}, settings: DEFAULT_SETTINGS }

export const useCatalog = create((set, get) => ({
  ...EMPTY,
  branchId: null,
  loaded: false,
  loading: false,
  fromCache: false,
  error: null,

  /** يحاول الجلب من الإنترنت، وإن فشل يستعمل النسخة المحلية */
  load: async (branchId) => {
    set({ loading: true, error: null, branchId })
    try {
      if (!navigator.onLine) throw new Error('offline')
      await syncPending() // لا نعيد تحميل المخزون قبل رفع الفواتير المعلّقة
      const c = await fetchCatalog(branchId)
      set({ ...c, loaded: true, fromCache: false, loading: false })
    } catch (e) {
      const cached = await loadCachedCatalog(branchId)
      if (cached) set({ ...cached, loaded: true, fromCache: true, loading: false })
      else set({ loading: false, error: 'لا توجد بيانات محلية بعد. اتصل بالإنترنت لأول تحميل.' })
    }
  },

  /** تحديث محلي بعد بيع (مخزون + نقاط/رصيد العميل) ليظهر فورًا حتى دون إنترنت */
  applySale: async ({ items, customerId, pointsUsed, pointsEarned, debt }) => {
    const { recipes, inventory, customers, branchId } = get()
    const inv = { ...inventory }
    const dec = (pid, q) => { const cur = inv[pid] || { quantity: 0, low: 0 }; inv[pid] = { ...cur, quantity: cur.quantity - q } }
    for (const { product, quantity } of items) {
      if (product.is_composite) recipes.filter((r) => r.product_id === product.id).forEach((r) => dec(r.ingredient_id, r.quantity * quantity))
      else if (product.track_stock) dec(product.id, quantity)
    }
    const nextCustomers = customerId
      ? customers.map((c) => (c.id === customerId
          ? { ...c, loyalty_points: c.loyalty_points - pointsUsed + pointsEarned, balance: Number(c.balance) + debt }
          : c))
      : customers
    set({ inventory: inv, customers: nextCustomers })
    const { categories, products, settings } = get()
    await saveCatalog(branchId, { categories, products, recipes, customers: nextCustomers, inventory: inv, settings, savedAt: Date.now() })
  },

  addCustomer: async (customer) => {
    const customers = [...get().customers, customer].sort((a, b) => a.name.localeCompare(b.name, 'ar'))
    set({ customers })
    const { branchId, categories, products, recipes, inventory, settings } = get()
    await saveCatalog(branchId, { categories, products, recipes, customers, inventory, settings, savedAt: Date.now() })
  },
}))
