import { useState } from 'react'
import { Printer, MessageCircle, CloudUpload } from 'lucide-react'
import Modal from './Modal'
import { supabase } from '../lib/supabase'
import { useLoad, must } from '../lib/admin'
import { getPending } from '../lib/sync'
import { receiptFromSale } from '../lib/receipts'
import { openWhatsApp, receiptText } from '../lib/whatsapp'
import { connectPrinter, isBluetoothSupported, isPrinterConnected, printReceipt } from '../lib/printer'
import { PAY_LABELS } from '../lib/payments'
import { usePrefs } from '../store/usePrefs'
import { useCatalog } from '../store/useCatalog'
import { toast } from '../store/useToast'
import { dateTime, money, num } from '../lib/format'
import { Loading, ErrorBox, Empty, Badge } from './admin/ui'

/** سجل فواتير اليوم لهذا الفرع (المرفوعة + المحلية المعلّقة) مع إعادة الطباعة/واتساب */
export default function InvoicesModal({ branch, onClose }) {
  const settings = useCatalog((s) => s.settings)
  const paper = usePrefs((s) => s.paper)
  const [open, setOpen] = useState(null)
  const { data, loading, error, reload } = useLoad(async () => {
    const start = new Date(); start.setHours(0, 0, 0, 0)
    const pending = (await getPending()).filter((s) => s.branch_id === branch.id && s._receipt).map((s) => ({ ...s._receipt, _local: true, _failed: s._failed }))
    let remote = []
    if (navigator.onLine) {
      remote = must(await supabase.from('sales').select('*,employees(full_name),customers(name,phone),sale_items(*)')
        .eq('branch_id', branch.id).gte('created_at', start.toISOString()).order('created_at', { ascending: false }).limit(100))
        .map((s) => ({ ...receiptFromSale(s, settings, branch.name), status: s.status }))
    }
    return [...pending.reverse(), ...remote]
  }, [branch.id])

  const print = async (r) => {
    try {
      if (!isPrinterConnected()) await connectPrinter()
      await printReceipt(r, paper)
    } catch (e) { if (e?.name !== 'NotFoundError') toast(e.message || 'تعذّرت الطباعة', 'error') }
  }
  const wa = (r) => { if (!openWhatsApp(r.customerPhone, receiptText(r))) toast('لا يوجد رقم هاتف صالح لهذا الزبون', 'error') }

  return (
    <Modal wide title="سجل فواتير اليوم" onClose={onClose}>
      {loading && !data && <Loading />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {data && (
        <ul className="divide-y divide-line pb-3">
          {data.map((r) => (
            <li key={r.id}>
              <button onClick={() => setOpen(open === r.id ? null : r.id)} className="flex w-full items-center justify-between gap-3 py-3 text-start">
                <span className="min-w-0">
                  <span className="block font-bold">{r.ref} · {money(r.total, r.currency)}</span>
                  <span className="block truncate text-xs text-ink-soft">{dateTime(r.date)}{r.ticket ? ` · ${r.ticket}` : ''}{r.customer ? ` · ${r.customer}` : ''}</span>
                </span>
                <span className="flex items-center gap-1.5">
                  {r._local && <Badge tone={r._failed ? 'bg-danger/10 text-danger' : 'bg-amber-pos/25 text-[#8A5A00]'}><CloudUpload size={12} className="inline" /> {r._failed ? 'مرفوضة' : 'بانتظار الرفع'}</Badge>}
                  {r.status && r.status !== 'completed' && <Badge tone="bg-danger/10 text-danger">مسترجعة</Badge>}
                  <Badge>{PAY_LABELS[r.method] || r.method}</Badge>
                </span>
              </button>
              {open === r.id && (
                <div className="mb-3 space-y-2 rounded-xl bg-paper p-3 text-sm">
                  {r.items.map((i, k) => <div key={k} className="flex justify-between"><span>{num(i.quantity)} × {i.name}</span><span>{num(i.total)}</span></div>)}
                  <div className="flex gap-2 pt-1">
                    {isBluetoothSupported() && <button className="btn-ghost flex-1 py-2" onClick={() => print(r)}><Printer size={16} /> طباعة</button>}
                    <button className="btn-ghost flex-1 py-2" onClick={() => wa(r)}><MessageCircle size={16} /> واتساب</button>
                  </div>
                </div>
              )}
            </li>
          ))}
          {data.length === 0 && <li><Empty>لا توجد فواتير اليوم</Empty></li>}
        </ul>
      )}
    </Modal>
  )
}
