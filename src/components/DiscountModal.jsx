import { useState } from 'react'
import Modal from './Modal'
import { useCart } from '../store/useCart'

export default function DiscountModal({ onClose, currency }) {
  const { discountType, discountValue, setDiscount } = useCart()
  const [type, setType] = useState(discountType || 'percent')
  const [value, setValue] = useState(discountValue ? String(discountValue) : '')

  const apply = () => {
    const v = Number(value)
    if (!v || v <= 0) setDiscount(null, 0)
    else setDiscount(type, type === 'percent' ? Math.min(v, 100) : v)
    onClose()
  }

  return (
    <Modal
      title="إضافة خصم"
      onClose={onClose}
      footer={
        <div className="flex gap-2 pb-2">
          <button className="btn-ghost flex-1" onClick={() => { setDiscount(null, 0); onClose() }}>إزالة الخصم</button>
          <button className="btn-primary flex-1" onClick={apply}>تطبيق</button>
        </div>
      }
    >
      <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl bg-paper p-1">
        {[['percent', 'نسبة %'], ['fixed', `مبلغ (${currency})`]].map(([k, l]) => (
          <button key={k} onClick={() => setType(k)} className={`rounded-lg py-2.5 font-bold ${type === k ? 'bg-white text-brand shadow-sm' : 'text-ink-soft'}`}>{l}</button>
        ))}
      </div>
      <input autoFocus inputMode="decimal" className="field mb-4 text-center text-2xl font-bold" placeholder="0" value={value} onChange={(e) => setValue(e.target.value.replace(/[^\d.]/g, ''))} />
    </Modal>
  )
}
