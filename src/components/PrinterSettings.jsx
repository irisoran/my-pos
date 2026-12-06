import { useState } from 'react'
import { Bluetooth, Printer, Image as ImageIcon } from 'lucide-react'
import Modal from './Modal'
import { usePrefs } from '../store/usePrefs'
import { useCatalog } from '../store/useCatalog'
import { toast } from '../store/useToast'
import { connectPrinter, isBluetoothSupported, isPrinterConnected, printerName, printReceipt, receiptPreviewURL, sampleReceipt } from '../lib/printer'

export default function PrinterSettings({ onClose }) {
  const { paper, setPaper, autoPrint, setAutoPrint } = usePrefs()
  const storeName = useCatalog((s) => s.settings.store_name)
  const [, force] = useState(0)
  const [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState(null)
  const supported = isBluetoothSupported()

  const run = async (fn, okMsg) => {
    setBusy(true)
    try { await fn(); if (okMsg) toast(okMsg, 'success') }
    catch (e) { if (e?.name !== 'NotFoundError') toast(e.message || 'فشلت العملية', 'error') }
    finally { setBusy(false); force((n) => n + 1) }
  }

  return (
    <Modal title="إعدادات الطابعة" onClose={onClose}>
      <div className="space-y-4 pb-2">
        {!supported && (
          <p className="rounded-xl bg-amber-pos/15 p-3 text-sm font-medium text-[#8A5A00]">
            هذا المتصفح لا يدعم Web Bluetooth (مثل Safari على iPhone). استخدم Chrome على أندرويد، ويمكنك مؤقتًا معاينة الإيصال كصورة.
          </p>
        )}

        <div>
          <p className="mb-2 text-sm font-bold text-ink-soft">مقاس الورق</p>
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-paper p-1">
            {['58', '80'].map((p) => (
              <button key={p} onClick={() => setPaper(p)} className={`rounded-lg py-2.5 font-bold ${paper === p ? 'bg-white text-brand shadow-sm' : 'text-ink-soft'}`}>{p} مم</button>
            ))}
          </div>
        </div>

        <label className="flex items-center justify-between rounded-xl border border-line p-3">
          <span className="font-bold">طباعة تلقائية بعد الدفع</span>
          <input type="checkbox" className="h-5 w-5 accent-[#0F6B4F]" checked={autoPrint} onChange={(e) => setAutoPrint(e.target.checked)} />
        </label>

        <div className="rounded-xl border border-line p-3">
          <p className="mb-2 flex items-center gap-2 text-sm">
            <Bluetooth size={18} className={isPrinterConnected() ? 'text-brand' : 'text-ink-mute'} />
            {isPrinterConnected() ? `متصلة: ${printerName()}` : printerName() ? `منقطعة: ${printerName()}` : 'لا توجد طابعة مرتبطة'}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button className="btn-primary" disabled={busy || !supported} onClick={() => run(connectPrinter, 'تم ربط الطابعة')}><Bluetooth size={18} /> ربط طابعة</button>
            <button className="btn-ghost" disabled={busy || !supported} onClick={() => run(() => printReceipt(sampleReceipt(storeName), paper), 'تمت الطباعة')}><Printer size={18} /> صفحة اختبار</button>
          </div>
        </div>

        <button className="btn-ghost w-full" onClick={async () => setPreview(await receiptPreviewURL(sampleReceipt(storeName), paper))}><ImageIcon size={18} /> معاينة الإيصال</button>
        {preview && <img src={preview} alt="معاينة الإيصال" className="mx-auto max-w-full rounded-lg border border-line" />}
      </div>
    </Modal>
  )
}
