import { CloudUpload, RefreshCw, Wifi, WifiOff, AlertTriangle } from 'lucide-react'
import { useSync } from '../store/useSync'

export default function SyncBadge() {
  const { online, pending, failed, syncing, sync } = useSync()
  const label = !online ? 'بدون إنترنت' : syncing ? 'مزامنة…' : pending ? `${pending} بانتظار الرفع` : 'متصل'
  const cls = !online ? 'bg-amber-pos/20 text-[#8A5A00]' : pending ? 'bg-amber-pos/20 text-[#8A5A00]' : 'bg-brand-soft text-brand-dark'
  return (
    <div className="flex items-center gap-1">
      <button
        onClick={() => online && sync()}
        className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${cls}`}
        title="مزامنة الآن"
      >
        {!online ? <WifiOff size={14} /> : syncing ? <RefreshCw size={14} className="animate-spin" /> : pending ? <CloudUpload size={14} /> : <Wifi size={14} />}
        {label}
      </button>
      {failed > 0 && (
        <span className="flex items-center gap-1 rounded-full bg-danger/10 px-2 py-1.5 text-xs font-bold text-danger" title="فواتير رفضها السيرفر">
          <AlertTriangle size={14} /> {failed}
        </span>
      )}
    </div>
  )
}
