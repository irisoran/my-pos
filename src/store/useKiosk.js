import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/** وضع الزبون (منيو ذاتي): يبقى مقفلًا حتى بعد إعادة تحميل التطبيق */
export const useKiosk = create(
  persist(
    (set) => ({
      active: false,
      table: '',
      enter: () => set({ active: true, table: '' }),
      exit: () => set({ active: false, table: '' }),
      setTable: (table) => set({ table }),
    }),
    { name: 'pos-kiosk' }
  )
)
