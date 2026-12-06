import { useState } from 'react'
import { Delete } from 'lucide-react'

export default function PinPad({ onSubmit, busy, error }) {
  const [pin, setPin] = useState('')
  const press = (d) => setPin((p) => (p.length < 6 ? p + d : p))
  const submit = () => { if (pin.length >= 4 && !busy) { onSubmit(pin); setPin('') } }

  return (
    <div className="mx-auto w-full max-w-xs">
      <div className="mb-6 flex justify-center gap-3" aria-label="رمز PIN">
        {Array.from({ length: 6 }).map((_, i) => (
          <span key={i} className={`h-3.5 w-3.5 rounded-full border-2 ${i < pin.length ? 'border-brand bg-brand' : 'border-line bg-white'}`} />
        ))}
      </div>
      <p className={`mb-3 h-5 text-center text-sm font-medium text-danger ${error ? '' : 'invisible'}`}>{error || '.'}</p>
      <div dir="ltr" className="grid grid-cols-3 gap-3">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button key={d} onClick={() => press(d)} className="h-16 rounded-2xl border border-line bg-white text-2xl font-bold active:bg-brand-soft">{d}</button>
        ))}
        <button onClick={() => setPin((p) => p.slice(0, -1))} aria-label="حذف" className="flex h-16 items-center justify-center rounded-2xl border border-line bg-white active:bg-brand-soft"><Delete /></button>
        <button onClick={() => press('0')} className="h-16 rounded-2xl border border-line bg-white text-2xl font-bold active:bg-brand-soft">0</button>
        <button onClick={submit} disabled={pin.length < 4 || busy} className="h-16 rounded-2xl bg-brand text-lg font-bold text-white disabled:opacity-40 active:bg-brand-dark">
          {busy ? '…' : 'دخول'}
        </button>
      </div>
    </div>
  )
}
