import { create } from 'zustand'
import { persist } from 'zustand/middleware'

// السلة الحالية (النشطة) في أعلى الحالة، والسلال المعلّقة (طاولات/زبائن) في parked
const fresh = () => ({
  ticketId: crypto.randomUUID(), ticketName: '', items: [], discountType: null, discountValue: 0,
  customer: null, pointsRedeemed: 0, sent: {}, createdAt: Date.now(),
})
const hasContent = (s) => s.items.length > 0 || !!s.ticketName.trim()
const snap = (s) => ({
  ticketId: s.ticketId, ticketName: s.ticketName, items: s.items, discountType: s.discountType,
  discountValue: s.discountValue, customer: s.customer, pointsRedeemed: s.pointsRedeemed, sent: s.sent, createdAt: s.createdAt,
})
const addTo = (t, product, qty) => {
  const i = t.items.findIndex((x) => x.product.id === product.id)
  return i >= 0 ? t.items.map((x, k) => (k === i ? { ...x, quantity: x.quantity + qty } : x)) : [...t.items, { product, quantity: qty }]
}

export const useCart = create(
  persist(
    (set, get) => ({
      ...fresh(),
      parked: [],

      add: (product, qty = 1) => set((s) => ({ items: addTo(s, product, qty) })),
      setQty: (id, quantity) => set((s) => ({
        items: quantity <= 0 ? s.items.filter((x) => x.product.id !== id) : s.items.map((x) => (x.product.id === id ? { ...x, quantity } : x)),
      })),
      remove: (id) => set((s) => ({ items: s.items.filter((x) => x.product.id !== id) })),
      setDiscount: (discountType, discountValue) => set({ discountType, discountValue }),
      setCustomer: (customer) => set({ customer, pointsRedeemed: 0 }),
      setPoints: (pointsRedeemed) => set({ pointsRedeemed }),
      setName: (ticketName) => set({ ticketName }),
      count: () => get().items.reduce((s, i) => s + i.quantity, 0),

      /** بعد الدفع: يفرغ السلة النشطة فقط ويُبقي الطاولات المعلّقة */
      clear: () => set({ ...fresh() }),

      /** يعلّق السلة الحالية (إن كان فيها شيء) ويفتح سلة جديدة */
      newTicket: (name = '') => set((s) => ({ parked: hasContent(s) ? [...s.parked, snap(s)] : s.parked, ...fresh(), ticketName: name })),

      /** يعلّق الحالية ويفتح المعلّقة المطلوبة */
      switchTo: (id) => set((s) => {
        const t = s.parked.find((p) => p.ticketId === id)
        if (!t) return s
        const rest = s.parked.filter((p) => p.ticketId !== id)
        return { parked: hasContent(s) ? [...rest, snap(s)] : rest, ...t }
      }),
      discardParked: (id) => set((s) => ({ parked: s.parked.filter((p) => p.ticketId !== id) })),

      /** يعلّم كل ما في السلة كمُرسَل للمطبخ */
      markSent: () => set((s) => ({ sent: Object.fromEntries(s.items.map((i) => [i.product.id, i.quantity])) })),

      /** طلب وصل من وضع الزبون وأُرسل للمطبخ: يُدمج في الطاولة بنفس الاسم أو تُنشأ طاولة */
      receiveSent: (name, items) => set((s) => {
        const apply = (t) => {
          let its = t.items
          const sent = { ...t.sent }
          for (const { product, quantity } of items) { its = addTo({ items: its }, product, quantity); sent[product.id] = (sent[product.id] || 0) + quantity }
          return { items: its, sent }
        }
        const same = (t) => t.ticketName.trim().toLowerCase() === name.trim().toLowerCase()
        if (same(s)) return apply(s)
        if (s.parked.some(same)) return { parked: s.parked.map((t) => (same(t) ? { ...t, ...apply(t) } : t)) }
        return { parked: [...s.parked, { ...fresh(), ticketName: name, ...apply({ items: [], sent: {} }) }] }
      }),

      resetAll: () => set({ ...fresh(), parked: [] }),
    }),
    {
      name: 'pos-cart',
      partialize: (s) => ({
        ticketId: s.ticketId, ticketName: s.ticketName, items: s.items, discountType: s.discountType, discountValue: s.discountValue,
        customer: s.customer, pointsRedeemed: s.pointsRedeemed, sent: s.sent, createdAt: s.createdAt, parked: s.parked,
      }),
    }
  )
)
