import { useMemo, useState } from 'react'
import { Banknote, CreditCard, Smartphone, Wallet, Printer, CheckCircle2, MessageCircle, Image as ImageIcon } from 'lucide-react'
import Modal from './Modal'
import { useCart } from '../store/useCart'
import { useCatalog } from '../store/useCatalog'
import { useSession } from '../store/useSession'
import { usePrefs } from '../store/usePrefs'
import { toast } from '../store/useToast'
import { useTotals } from '../lib/useTotals'
import { completeSale } from '../lib/checkout'
import { money, num } from '../lib/format'
import { openWhatsApp, receiptText } from '../lib/whatsapp'
import { connectPrinter, isBluetoothSupported, isPrinterConnected, printReceipt, receiptPreviewURL } from '../lib/printer'

const METHODS = [
  { key: 'cash', label: 'نقدي', Icon: Banknote },
  { key: 'edahabia', label: 'الذهبية', Icon: CreditCard },
  { key: 'cib', label: 'CIB', Icon: CreditCard },
  { key: 'baridimob', label: 'BaridiMob', Icon: Smartphone },
  { key: 'credit', label: 'آجل', Icon: Wallet },
]

export default function PaymentModal({ onClose }) {
  const cart = useCart()
  const settings = useCatalog((s) => s.settings)
  const { branch, employee } = useSession()
  const { paper, autoPrint } = usePrefs()
  const totals = useTotals()
  const cur = settings.currency

  const [method, setMethod] = useState('cash')
  const [paid, setPaid] = useState('')
  const [busy, setBusy] = useState(false)
  const [receipt, setReceipt] = useState(null)
  const [preview, setPreview] = useState(null)
  const [waOpen, setWaOpen] = useState(false)
  const [waPhone, setWaPhone] = useState('')

  const paidNum = Number(paid) || 0
  const customer = cart.customer
  const quick = useMemo(() => {
    const t = totals.total
    return [...new Set([t, ...[100, 500, 1000, 2000].map((s) => Math.ceil(t / s) * s)])].filter((v) => v >= t).slice(0, 4)
  }, [totals.total])

  const maxPoints = customer && settings.point_value > 0
    ? Math.min(customer.loyalty_points, Math.ceil((totals.subtotal - totals.discount) / settings.point_value))
    : 0

  const valid = method === 'cash' ? paidNum >= totals.total : method === 'credit' ? !!customer : true

  const print = async (r, manual = false) => {
    try {
      if (!isPrinterConnected()) {
        if (!manual) return
        await connectPrinter()
      }
      await printReceipt(r, paper)
    } catch (e) {
      if (e?.name !== 'NotFoundError') toast(e.message || 'تعذّرت الطباعة', 'error')
    }
  }

  const sendWA = () => {
    const ok = openWhatsApp(receipt.customerPhone || waPhone, receiptText(receipt))
    if (!ok) toast('رقم الهاتف غير صالح (مثال: 0770123456)', 'error')
  }

  const confirm = async () => {
    setBusy(true)
    try {
      const r = await completeSale({
        cart: { items: cart.items, customer: cart.customer, discountType: cart.discountType, discountValue: cart.discountValue },
        totals, method, paid: method === 'cash' ? paidNum : method === 'credit' ? paidNum : totals.total, branch, employee,
      })
      cart.clear()
      setReceipt(r)
      if (autoPrint) print(r)
    } catch (e) {
      toast('تعذّر حفظ الفاتورة: ' + (e.message || ''), 'error')
    } finally { setBusy(false) }
  }

  if (receipt) {
    return (
      <Modal title="تم البيع" onClose={onClose}>
        <div className="space-y-4 pb-2 text-center">
          <CheckCircle2 size={56} className="mx-auto text-brand" />
          <p className="text-3xl font-bold">{money(receipt.total, cur)}</p>
          {receipt.method === 'cash' && <p className="text-lg">الباقي للعميل: <b className="text-brand">{money(receipt.change, cur)}</b></p>}
          {receipt.pointsEarned > 0 && <p className="text-sm text-ink-soft">نقاط مكتسبة: {receipt.pointsEarned}</p>}
          <p className="text-xs text-ink-mute">رقم الإيصال {receipt.ref}</p>
          <div className="grid grid-cols-2 gap-2">
            {isBluetoothSupported()
              ? <button className="btn-ghost" onClick={() => print(receipt, true)}><Printer size={18} /> طباعة</button>
              : <button className="btn-ghost" onClick={async () => setPreview(await receiptPreviewURL(receipt, paper))}><ImageIcon size={18} /> معاينة</button>}
            <button className="btn-primary" onClick={onClose}>بيع جديد</button>
          </div>
          <button className="btn w-full bg-[#25D366] text-white" onClick={() => (receipt.customerPhone ? sendWA() : setWaOpen(true))}><MessageCircle size={18} /> إرسال الفاتورة عبر واتساب</button>
          {waOpen && !receipt.customerPhone && (
            <div className="flex gap-2">
              <input autoFocus dir="ltr" inputMode="tel" className="field text-center" placeholder="رقم الزبون 0770…" value={waPhone} onChange={(e) => setWaPhone(e.target.value)} />
              <button className="btn-primary px-4" onClick={sendWA}>إرسال</button>
            </div>
          )}
          {preview && <img src={preview} alt="الإيصال" className="mx-auto max-w-full rounded-lg border border-line" />}
        </div>
      </Modal>
    )
  }

  return (
    <Modal
      title="الدفع"
      onClose={onClose}
      footer={<button className="btn-primary mb-2 w-full py-4 text-lg" disabled={!valid || busy} onClick={confirm}>{busy ? '…' : 'إتمام الدفع'}</button>}
    >
      <p className="mb-1 text-center text-sm text-ink-soft">المطلوب</p>
      <p className="mb-4 text-center text-4xl font-bold text-brand">{money(totals.total, cur)}</p>

      <div className="mb-4 grid grid-cols-3 gap-2 rounded-xl bg-paper p-1">
        {METHODS.map(({ key, label, Icon }) => (
          <button key={key} onClick={() => setMethod(key)} className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 font-bold ${method === key ? 'bg-white text-brand shadow-sm' : 'text-ink-soft'}`}>
            <Icon size={18} /> {label}
          </button>
        ))}
      </div>

      {customer && maxPoints > 0 && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-line p-3">
          <div className="text-sm"><p className="font-bold">استبدال نقاط الولاء</p><p className="text-ink-soft">المتاح {customer.loyalty_points} (كل نقطة = {num(settings.point_value)} {cur})</p></div>
          <input inputMode="numeric" className="w-20 rounded-lg border border-line px-2 py-2 text-center font-bold" placeholder="0"
            value={cart.pointsRedeemed || ''} onChange={(e) => cart.setPoints(Math.min(Number(e.target.value.replace(/\D/g, '')) || 0, maxPoints))} />
        </div>
      )}

      {method === 'cash' && (
        <>
          <input autoFocus inputMode="decimal" className="field mb-3 text-center text-2xl font-bold" placeholder="المبلغ المدفوع" value={paid} onChange={(e) => setPaid(e.target.value.replace(/[^\d.]/g, ''))} />
          <div className="mb-3 flex flex-wrap gap-2">
            {quick.map((v) => <button key={v} onClick={() => setPaid(String(v))} className="btn-ghost flex-1 px-3 py-2">{num(v)}</button>)}
          </div>
          {paidNum >= totals.total && <p className="mb-2 text-center text-lg">الباقي: <b className="text-brand">{money(paidNum - totals.total, cur)}</b></p>}
        </>
      )}

      {method === 'credit' && (
        customer ? (
          <>
            <input inputMode="decimal" className="field mb-2 text-center text-xl font-bold" placeholder="دفعة مقدّمة (اختياري)" value={paid} onChange={(e) => setPaid(e.target.value.replace(/[^\d.]/g, ''))} />
            <p className="mb-2 text-center text-sm text-danger">يُسجَّل على {customer.name}: {money(Math.max(totals.total - paidNum, 0), cur)}</p>
          </>
        ) : <p className="mb-2 rounded-xl bg-amber-pos/15 p-3 text-center text-sm font-medium text-[#8A5A00]">اختر عميلًا من السلة لاستعمال البيع الآجل</p>
      )}
    </Modal>
  )
}
