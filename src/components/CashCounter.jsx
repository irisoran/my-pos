import { useEffect, useState } from 'react'

// فئات الدينار الجزائري (أوراق ثم قطع)
const DENOMS = [2000, 1000, 500, 200, 100, 50, 20, 10, 5]

/** عدّاد فئات النقد: يحسب المجموع تلقائيًا ويمرّره عبر onTotal */
export default function CashCounter({ onTotal }) {
  const [c, setC] = useState({})
  const total = DENOMS.reduce((s, d) => s + d * (Number(c[d]) || 0), 0)
  useEffect(() => { onTotal(total) }, [total]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="rounded-2xl border border-line bg-paper p-3">
      <div className="grid grid-cols-3 gap-2">
        {DENOMS.map((d) => (
          <label key={d} className="flex items-center gap-1.5 rounded-xl bg-white px-2 py-1.5">
            <span className="w-11 text-sm font-bold text-ink-soft">{d}</span>
            <span className="text-ink-mute">×</span>
            <input dir="ltr" inputMode="numeric" className="w-full min-w-0 text-center font-bold" placeholder="0" value={c[d] || ''} onChange={(e) => setC({ ...c, [d]: e.target.value.replace(/\D/g, '').slice(0, 4) })} />
          </label>
        ))}
      </div>
      <p className="mt-2 text-center font-bold">المجموع: {total.toLocaleString('en-US')}</p>
    </div>
  )
}
