const MAP = {
  new: ['بانتظار المطبخ', 'bg-amber-pos/25 text-[#8A5A00]'],
  preparing: ['قيد التحضير', 'bg-ink/10 text-ink-soft'],
  ready: ['جاهز ✓', 'bg-brand text-white'],
}

export default function KitchenBadge({ status }) {
  if (!status) return null
  const [label, tone] = MAP[status]
  return <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-bold ${tone}`}>{label}</span>
}
