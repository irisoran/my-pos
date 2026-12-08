import { useMemo, useState } from 'react'
import { Banknote, CreditCard, Smartphone, Wallet, Printer, CheckCircle2, MessageCircle, Eraser, Image as ImageIcon } from 'lucide-react'
import Modal from './Modal'
import UpgradeModal from './UpgradeModal'
import { useCart } from '../store/useCart'
import { useCatalog } from '../store/useCatalog'
import { useSession } from '../store/useSession'
import { usePrefs } from '../store/usePrefs'
import { toast } from '../store/useToast'
import { markTicketServed } from '../store/useKitchen'
import { useTotals } from '../lib/useTotals'
import { completeSale } from '../lib/checkout'
import { invoicesToday } from '../lib/limits'
import { isProRow } from '../lib/plan'
import { FREE_LIMITS } from '../lib/config'
import { NOTES, changeBreakdown } from '../lib/payments'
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
  const pro = isProRow(settings)

  const [method, setMethod] = useState('cash')
  const [paid, setPaid] = useState('')
  const [busy, setBusy] = useState(false)
  const [receipt, setReceipt] = useState(null)
  const [preview, setPreview] = useState(null)
  const [waOpen, setWaOpen] = useState(false)
  const [waPhone, setWaPhone] = useState('')
  const [upgrade, setUpgrade] = useState('')

  const paidNum = Number(paid) || 0
  const customer = cart.customer
  const change = paidNum - totals.total

  const maxPoints = customer && settings.point_value > 0
    ? Math.min(customer.loyalty_points, Math.ceil((totals.subtotal - totals.discount) / settings.point_value))
    : 0
  const debtNow = method === 'credit' ? Math.max(totals.total - paidNum, 0) : 0
  const creditBlocked = method === 'credit' && !pro && customer && Number(customer.balance) + debtNow > FREE_LIMITS.creditPerCustomer
  const valid = method === 'cash' ? paidNum >= totals.total : method === 'credit' ? !!customer && !creditBlocked : true
  const breakdown = useMemo(() => (method === 'cash' && change >= 1 ? changeBreakdown(change) : []), [method, change])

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
    if (!openWhatsApp(receipt.customerPhone || waPhone, receiptText(receipt))) toast('رقم الهاتف غير صالح (مثال: 0770123456)', 'error')
  }

  const confirm = async () => {
    if (!pro) {
      if ((await invoicesToday()) >= FREE_LIMITS.invoicesPerDay) return setUpgrade(`وصلت إلى ${FREE_LIMITS.invoicesPerDay} فاتورة اليوم، وهو حد النسخة المجانية.`)
      if (creditBlocked) return setUpgrade(`الحد الأقصى للآجل في النسخة المجانية ${num(FREE_LIMITS.creditPerCustomer)} ${cur} لكل زبون.`)
    }
    setBusy(true)
    try {
      const { ticketId, ticketName } = cart
      const r = await completeSale({
        cart: { items: cart.items, customer: cart.customer, discountType: cart.discountType, discountValue: cart.discountValue, ticketName },
        totals, method, paid: method === 'cash' || method === 'credit' ? paidNum : totals.total, branch, employee,
      })
      cart.clear()                       // تُفرَّغ الطاولة/السلة بعد الفاتورة الرسمية
      markTicketServed(ticketId, ticketName)  // تُنهى طلباتها في شاشة المطبخ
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
          {receipt.method === 'cash' && (
            <div className="rounded-2xl bg-brand-soft p-3">
              <p className="text-sm text-ink-soft">الباقي للزبون</p>
              <p className="text-3xl font-bold text-brand-dark">{money(receipt.change, cur)}</p>
            </div>
          )}
          {receipt.ticket && <p className="text-sm text-ink-soft">الطلب: {receipt.ticket}</p>}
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
      title={cart.ticketName ? `الدفع — ${cart.ticketName}` : 'الدفع'}
      onClose={onClose}
      footer={<button className="btn-primary mb-2 w-full py-4 text-lg" disabled={!valid || busy} onClick={confirm}>{busy ? '…' : 'إتمام الدفع'}</button>}
    >
      <p className="mb-1 text-center text-sm text-ink-soft">المطلوب</p>
      <p className="mb-4 text-center text-4xl font-bold text-brand">{money(totals.total, cur)}</p>

      <div className="mb-4 grid grid-cols-3 gap-2 rounded-xl bg-paper p-1">
        {METHODS.map(({ key, label, Icon }) => (
          <button key={key} onClick={() => setMethod(key)} className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-sm font-bold ${method === key ? 'bg-white text-brand shadow-sm' : 'text-ink-soft'}`}>
            <Icon size={17} /> {label}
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
        <div className="space-y-3">
          <p className="text-center text-sm font-bold text-ink-soft">ماذا دفع الزبون؟ (اضغط الأوراق تباعًا)</p>
          <div className="grid grid-cols-4 gap-2">
            {NOTES.map((v) => (
              <button key={v} onClick={() => setPaid(String(paidNum + v))} className="rounded-xl border-2 border-brand bg-brand-soft py-3 text-lg font-bold text-brand-dark active:bg-brand active:text-white">+{v}</button>
            ))}
          </div>
          <div className="flex gap-2">
            <button className="btn-ghost flex-1 py-2" onClick={() => setPaid(String(totals.total))}>المبلغ بالضبط</button>
            <button className="btn-ghost px-4 py-2" onClick={() => setPaid('')} aria-label="مسح"><Eraser size={18} /></button>
          </div>
          <input inputMode="decimal" className="field text-center text-2xl font-bold" placeholder="المبلغ المدفوع" value={paid} onChange={(e) => setPaid(e.target.value.replace(/[^\d.]/g, ''))} />
          {paidNum > 0 && (
            change >= 0
              ? (
                <div className="rounded-2xl bg-brand-soft p-3 text-center">
                  <p className="text-sm text-ink-soft">الباقي للزبون</p>
                  <p className="text-3xl font-bold text-brand-dark">{money(change, cur)}</p>
                  {breakdown.length > 0 && <p className="mt-1 text-sm text-ink-soft" dir="ltr">{breakdown.map(([d, n]) => `${d}×${n}`).join('  +  ')}</p>}
                </div>
              )
              : <p className="rounded-2xl bg-danger/10 p-3 text-center text-lg font-bold text-danger">ناقص {money(-change, cur)}</p>
          )}
        </div>
      )}

      {method === 'credit' && (
        customer ? (
          <>
            <input inputMode="decimal" className="field mb-2 text-center text-xl font-bold" placeholder="دفعة مقدّمة (اختياري)" value={paid} onChange={(e) => setPaid(e.target.value.replace(/[^\d.]/g, ''))} />
            <p className="mb-2 text-center text-sm text-danger">يُسجَّل على {customer.name}: {money(debtNow, cur)}</p>
            {creditBlocked && <p className="rounded-xl bg-amber-pos/15 p-3 text-center text-sm font-medium text-[#8A5A00]">تجاوز الحد المسموح للآجل في النسخة المجانية ({num(FREE_LIMITS.creditPerCustomer)} {cur}).</p>}
          </>
        ) : <p className="mb-2 rounded-xl bg-amber-pos/15 p-3 text-center text-sm font-medium text-[#8A5A00]">اختر عميلًا من السلة لاستعمال البيع الآجل</p>
      )}
      {upgrade && <UpgradeModal reason={upgrade} onClose={() => setUpgrade('')} />}
    </Modal>
  )
}
