import { create } from 'zustand'

export const useNav = create((set) => ({
  view: 'pos', // 'pos' | 'admin'
  go: (view) => set({ view }),
}))
