import { useState } from 'react'
import { Printer, MessageCircle, Undo2, FileText } from 'lucide-react'
import ReturnModal from './ReturnModal'
import { openWhatsApp, receiptText, receiptSummaryText } from '../lib/whatsapp'
import { connectPrinter, isBluetoothSupported, isPrinterConnected, printReceipt } from '../lib/printer'
import { usePrefs } from '../store/usePrefs'
import { toast } from '../store/useToast'
import { dateTime, money, num } from '../lib/format'

/** تفاصيل فاتورة: الأصناف + سجل المرتجعات + طباعة + واتساب (إيصال أو ملخص) + استرداد */
export default function InvoiceDetail({ r, onChanged }) {
  const paper = usePrefs((s) => s.paper)
  const [phone, setPhone] = useState('')
  const [ask, setAsk] = useState(null)       // 'full' | 'summary' عند غياب رقم الزبون
  const [ret, setRet] = useState(false)
  const raw = r.raw
  const canReturn = !r._local && raw && raw.status === 'completed'

  const print = async () => {
    try {
      if (!isPrinterConnected()) await connectPrinter()
      await printReceipt(r, paper)
    } catch (e) { if (e?.name !== 'NotFoundError') toast(e.message || 'تعذّرت الطباعة', 'error') }
  }
  const send = (kind, number = r.customerPhone) => {
    const text = kind === 'full' ? receiptText(r) : receiptSummaryText(r)
    if (openWhatsApp(number, text)) { setAsk(null); return }
    if (!number) setAsk(kind)
    else toast('رقم الهاتف غير صالح (مثال: 0770123456)', 'error')
  }

  return (
    <div className="mb-3 space-y-2 rounded-xl bg-paper p-3 text-sm">
      {r.items.map((i, k) => <div key={k} className="flex justify-between"><span>{num(i.quantity)} × {i.name}</span><span>{num(i.total)}</span></div>)}
      {raw?.sale_returns?.length > 0 && (
        <div className="rounded-lg bg-white p-2 text-xs">
          <p className="mb-1 font-bold text-danger">المرتجعات</p>
          {raw.sale_returns.map((x, i) => (
            <p key={i} className="flex justify-between"><span>{dateTime(x.created_at)} · {x.employees?.full_name || '—'}{x.by_manager ? ' (مدير)' : ' (برمز الاسترداد)'}</span><b>{money(x.total_refund, r.currency)}</b></p>
          ))}
        </div>
      )}
      <div className="grid grid-cols-2 gap-2 pt-1">
        <button className="btn w-full bg-[#25D366] py-2 text-white" onClick={() => send('full')}><MessageCircle size={16} /> واتساب: إيصال</button>
        <button className="btn-ghost py-2" onClick={() => send('summary')}><FileText size={16} /> واتساب: ملخص</button>
        {isBluetoothSupported() && <button className="btn-ghost py-2" onClick={print}><Printer size={16} /> طباعة</button>}
        {canReturn && <button className="btn-ghost py-2 text-danger" onClick={() => setRet(true)}><Undo2 size={16} /> استرداد</button>}
      </div>
      {ask && (
        <div className="flex gap-2">
          <input autoFocus dir="ltr" inputMode="tel" className="field text-center" placeholder="رقم الزبون 0770…" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <button className="btn-primary px-4" onClick={() => send(ask, phone)}>إرسال</button>
        </div>
      )}
      {ret && <ReturnModal sale={raw} onClose={() => setRet(false)} onDone={onChanged} />}
    </div>
  )
}
