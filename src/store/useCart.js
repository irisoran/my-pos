import { create } from 'zustand'

export const useCart = create((set, get) => ({
  items: [],            // [{ product, quantity }]
  discountType: null,   // 'percent' | 'fixed' | null
  discountValue: 0,
  customer: null,
  pointsRedeemed: 0,

  add: (product, qty = 1) => set((s) => {
    const i = s.items.findIndex((x) => x.product.id === product.id)
    if (i >= 0) return { items: s.items.map((x, k) => (k === i ? { ...x, quantity: x.quantity + qty } : x)) }
    return { items: [...s.items, { product, quantity: qty }] }
  }),
  setQty: (id, quantity) => set((s) => ({
    items: quantity <= 0 ? s.items.filter((x) => x.product.id !== id) : s.items.map((x) => (x.product.id === id ? { ...x, quantity } : x)),
  })),
  remove: (id) => set((s) => ({ items: s.items.filter((x) => x.product.id !== id) })),
  setDiscount: (discountType, discountValue) => set({ discountType, discountValue }),
  setCustomer: (customer) => set({ customer, pointsRedeemed: 0 }),
  setPoints: (pointsRedeemed) => set({ pointsRedeemed }),
  clear: () => set({ items: [], discountType: null, discountValue: 0, customer: null, pointsRedeemed: 0 }),
  count: () => get().items.reduce((s, i) => s + i.quantity, 0),
}))
