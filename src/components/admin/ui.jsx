import { Loader2 } from 'lucide-react'

export const Field = ({ label, hint, children }) => (
  <label className="block">
    <span className="mb-1 block text-sm font-bold text-ink-soft">{label}</span>
    {children}
    {hint && <span className="mt-1 block text-xs text-ink-mute">{hint}</span>}
  </label>
)

export const Toggle = ({ label, checked, onChange, hint }) => (
  <label className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white px-3 py-2.5">
    <span><span className="block font-medium">{label}</span>{hint && <span className="block text-xs text-ink-mute">{hint}</span>}</span>
    <input type="checkbox" className="h-5 w-5 shrink-0 accent-[#0F6B4F]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
  </label>
)

export const Segmented = ({ options, value, onChange, className = '' }) => (
  <div className={`flex gap-1 overflow-x-auto rounded-xl bg-paper p-1 ${className}`}>
    {options.map(([k, l]) => (
      <button key={k} onClick={() => onChange(k)} className={`shrink-0 flex-1 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-bold ${value === k ? 'bg-white text-brand shadow-sm' : 'text-ink-soft'}`}>{l}</button>
    ))}
  </div>
)

export const Stat = ({ label, value, tone = '' }) => (
  <div className="rounded-2xl border border-line bg-white p-3">
    <p className="text-xs font-medium text-ink-soft">{label}</p>
    <p className={`mt-1 truncate text-lg font-bold ${tone}`}>{value}</p>
  </div>
)

export const Loading = () => <div className="flex justify-center py-16 text-ink-soft"><Loader2 className="animate-spin" /></div>
export const ErrorBox = ({ message, onRetry }) => (
  <div className="m-4 rounded-xl bg-danger/10 p-4 text-center text-sm font-medium text-danger">
    {message}{onRetry && <button onClick={onRetry} className="ms-3 underline">إعادة المحاولة</button>}
  </div>
)
export const Empty = ({ children }) => <p className="py-14 text-center text-ink-soft">{children}</p>

export const Select = ({ value, onChange, children, className = '' }) => (
  <select value={value} onChange={(e) => onChange(e.target.value)} className={`field ${className}`}>{children}</select>
)

export const Badge = ({ children, tone = 'bg-paper text-ink-soft' }) => <span className={`rounded-md px-1.5 py-0.5 text-xs font-bold ${tone}`}>{children}</span>

export const Th = ({ children, end }) => <th className={`whitespace-nowrap px-3 py-2 text-xs font-bold text-ink-soft ${end ? 'text-end' : 'text-start'}`}>{children}</th>
export const Td = ({ children, end, bold, tone = '' }) => <td className={`whitespace-nowrap px-3 py-2.5 ${end ? 'text-end' : 'text-start'} ${bold ? 'font-bold' : ''} ${tone}`}>{children}</td>
