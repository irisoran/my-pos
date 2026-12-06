import { X } from 'lucide-react'

export default function Modal({ title, onClose, children, wide = false, footer }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/55 md:items-center" onClick={onClose}>
      <div
        className={`sheet-pad flex max-h-[92dvh] w-full flex-col rounded-t-3xl bg-white md:rounded-3xl ${wide ? 'md:max-w-2xl' : 'md:max-w-md'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 pb-2 pt-4">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} aria-label="إغلاق" className="rounded-full p-2 active:bg-paper"><X size={22} /></button>
        </div>
        <div className="overflow-y-auto px-5 pb-3">{children}</div>
        {footer && <div className="border-t border-line px-5 pt-3">{footer}</div>}
      </div>
    </div>
  )
}
