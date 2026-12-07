import { Sparkles, Check } from 'lucide-react'
import Modal from './Modal'
import { supabase } from '../lib/supabase'
import { useCatalog } from '../store/useCatalog'
import { FREE_LIMITS, SUPPORT_EMAIL, SUPPORT_WHATSAPP } from '../lib/config'
import { waLink } from '../lib/whatsapp'

export default function UpgradeModal({ onClose, reason }) {
  const store = useCatalog((s) => s.settings.store_name)

  const contact = async () => {
    const { data } = await supabase.auth.getSession()
    const text = `السلام عليكم، أرغب في ترقية متجري «${store}» إلى الباقة برو.\nالبريد: ${data.session?.user.email || ''}`
    if (SUPPORT_WHATSAPP) window.open(waLink(SUPPORT_WHATSAPP, text), '_blank', 'noopener')
    else window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('ترقية إلى برو')}&body=${encodeURIComponent(text)}`
  }

  return (
    <Modal title="الترقية إلى برو" onClose={onClose} footer={<button className="btn-primary mb-2 w-full" onClick={contact}>تواصل لتفعيل برو</button>}>
      <div className="space-y-3 pb-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-pos/20 text-[#8A5A00]"><Sparkles /></div>
        {reason && <p className="rounded-xl bg-amber-pos/15 p-3 text-sm font-medium text-[#8A5A00]">{reason}</p>}
        <p className="font-bold">الباقة المجانية: {FREE_LIMITS.products} منتجًا وفرع واحد.</p>
        <ul className="space-y-1.5 text-ink-soft">
          {['منتجات غير محدودة', 'فروع ومستودعات غير محدودة', 'دعم أولوية'].map((t) => (
            <li key={t} className="flex items-center gap-2"><Check size={16} className="text-brand" /> {t}</li>
          ))}
        </ul>
        <p className="text-sm text-ink-mute">بعد تفعيل الاشتراك ستظهر الميزات بعد إعادة تحميل التطبيق.</p>
      </div>
    </Modal>
  )
}
