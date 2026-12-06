import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const usePrefs = create(
  persist(
    (set) => ({
      paper: '58',        // '58' | '80'
      autoPrint: false,
      setPaper: (paper) => set({ paper }),
      setAutoPrint: (autoPrint) => set({ autoPrint }),
    }),
    { name: 'pos-prefs' }
  )
)
