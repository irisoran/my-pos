import { useToast } from '../store/useToast'

const tone = { info: 'bg-ink text-white', success: 'bg-brand text-white', error: 'bg-danger text-white' }

export default function Toaster() {
  const toasts = useToast((s) => s.toasts)
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[100] flex flex-col items-center gap-2 px-4">
      {toasts.map((t) => (
        <div key={t.id} className={`rounded-xl px-4 py-2 text-sm font-medium shadow-lg ${tone[t.type] || tone.info}`}>{t.message}</div>
      ))}
    </div>
  )
}
