import { create } from 'zustand'
import { getPending, syncPending } from '../lib/sync'

export const useSync = create((set, get) => ({
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  pending: 0,
  failed: 0,
  syncing: false,
  lastSync: 0,
  refreshPending: async () => {
    const q = await getPending()
    set({ pending: q.filter((s) => !s._failed).length, failed: q.filter((s) => s._failed).length })
  },
  sync: async () => {
    if (get().syncing) return
    set({ syncing: true })
    try {
      const r = await syncPending()
      if (r.synced > 0) set({ lastSync: Date.now() })
    } finally {
      set({ syncing: false })
      await get().refreshPending()
    }
  },
}))

let started = false
export function startSyncEngine() {
  if (started) return
  started = true
  const s = useSync.getState
  s().refreshPending()
  const tryNow = () => { if (navigator.onLine) s().sync() }
  window.addEventListener('online', () => { useSync.setState({ online: true }); tryNow() })
  window.addEventListener('offline', () => useSync.setState({ online: false }))
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tryNow() })
  setInterval(tryNow, 30000)
  tryNow()
}
