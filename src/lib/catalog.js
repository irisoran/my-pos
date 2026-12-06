import { get, set } from 'idb-keyval'
import { supabase, fetchAll } from './supabase'

export const DEFAULT_SETTINGS = {
  store_name: 'متجري', currency: 'دج', tax_rate: 0, prices_include_tax: true,
  points_per_currency: 100, point_value: 1, receipt_footer: 'شكرًا لزيارتكم',
}

/** يجلب الكتالوج من Supabase ويحفظ نسخة محلية للعمل دون إنترنت */
export async function fetchCatalog(branchId) {
  const [categories, products, recipes, inventory, customers, settingsRes] = await Promise.all([
    fetchAll(() => supabase.from('categories').select('*').order('sort_order').order('name')),
    fetchAll(() => supabase.from('products').select('*').eq('is_active', true).order('name')),
    fetchAll(() => supabase.from('recipes').select('*')),
    fetchAll(() => supabase.from('inventory').select('product_id, quantity, low_stock_threshold').eq('branch_id', branchId)),
    fetchAll(() => supabase.from('customers').select('*').order('name')),
    supabase.from('settings').select('*').eq('id', 1).single(),
  ])
  if (settingsRes.error) throw settingsRes.error

  const catalog = {
    categories, products, recipes, customers,
    inventory: Object.fromEntries(inventory.map((r) => [r.product_id, { quantity: Number(r.quantity), low: Number(r.low_stock_threshold) }])),
    settings: { ...DEFAULT_SETTINGS, ...settingsRes.data },
    savedAt: Date.now(),
  }
  await set(`catalog:${branchId}`, catalog)
  return catalog
}

export const loadCachedCatalog = (branchId) => get(`catalog:${branchId}`)
export const saveCatalog = (branchId, catalog) => set(`catalog:${branchId}`, catalog)
