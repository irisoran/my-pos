import { useState } from 'react'
import Modal from './Modal'
import { useCart } from '../store/useCart'

/** تعليق السلة الحالية باسم أو رقم لاسترجاعها لاحقًا من الشريط العلوي */
export default function HoldModal({ onClose, onHeld }) {
  const parked = useCart((s) => s.parked)
  const [name, setName] = useState(`سلة ${parked.length + 1}`)

  const hold = () => {
    const { setName: apply, newTicket } = useCart.getState()
    apply(name.trim() || `سلة ${parked.length + 1}`)
    newTicket('')            // يعلّق الحالية ويفتح سلة جديدة فارغة
    onHeld?.()
    onClose()
  }

  return (
    <Modal title="تعليق السلة" onClose={onClose} footer={<button className="btn-primary mb-2 w-full" onClick={hold}>تعليق</button>}>
      <div className="space-y-3 pb-3">
        <p className="text-sm text-ink-soft">أعطِ السلة اسمًا أو رقمًا (مثال: «أحمد» أو «سلة 2») لتجدها في الشريط العلوي.</p>
        <input autoFocus className="field text-center text-xl font-bold" value={name} onChange={(e) => setName(e.target.value)} onFocus={(e) => e.target.select()} />
      </div>
    </Modal>
  )
}
