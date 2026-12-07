import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { useCart } from './useCart'

export const useSession = create(
  persist(
    (set) => ({
      branch: null,     // { id, name }
      employee: null,   // { id, full_name, role, branch_id }
      setBranch: (branch) => set({ branch, employee: null }),
      setEmployee: (employee) => set({ employee }),
      logout: () => set({ employee: null }),
      changeBranch: () => { useCart.getState().resetAll(); set({ branch: null, employee: null }) },
    }),
    { name: 'pos-session' }
  )
)

export const ROLE_LABELS = { general_manager: 'مدير عام', branch_manager: 'مدير فرع', cashier: 'كاشير' }
