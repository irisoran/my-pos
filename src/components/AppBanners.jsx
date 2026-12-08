import { useEffect, useState } from 'react'
import { X, Megaphone, AlertTriangle, MessageCircle } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useCatalog } from '../store/useCatalog'
import { useSession } from '../store/useSession'
import { daysLeft } from '../lib/plan'
import { contactSupport } from '../lib/support'
import UpgradeModal from './UpgradeModal'

const DISMISS_KEY = 'dismissed-broadcasts'

/** شريط أعلى التطبيق: تنبيه قرب انتهاء الاشتراك (3 أيام) + إشعارات المالك العامة */
export default function AppBanners() {
  const settings = useCatalog((s) => s.settings)
  const loaded = useCatalog((s) => s.loaded)
  const branch = useSession((s) => s.branch)
  const [items, setItems] = useState([])
  const [hidden, setHidden] = useState(() => JSON.parse(localStorage.getItem(DISMISS_KEY) || '[]'))
  const [upgrade, setUpgrade] = useState(false)

  useEffect(() => {
    const load = () => { if (navigator.onLine) supabase.from('broadcasts').select('id,message,kind').order('created_at', { ascending: false }).limit(3).then(({ data }) => setItems(data || [])) }
    load()
    const t = setInterval(load, 10 * 60 * 1000)
    window.addEventListener('online', load)
    return () => { clearInterval(t); window.removeEventListener('online', load) }
  }, [])

  const dismiss = (id) => {
    const next = [...hidden, id].slice(-50)
    setHidden(next); localStorage.setItem(DISMISS_KEY, JSON.stringify(next))
  }
  const renew = () => contactSupport(`السلام عليكم، أرغب في تجديد اشتراك برو لمتجري «${settings.store_name}».`, 'تجديد برو')

  const left = loaded ? daysLeft(settings) : null
  const soon = left !== null && left > 0 && left <= 3
  const expired = loaded && settings.plan === 'pro' && left !== null && left <= 0
  const list = items.filter((b) => !hidden.includes(b.id))
  if (!soon && !expired && !list.length) return null

  return (
    <div className="z-30 shrink-0" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      {(soon || expired) && (
        <div className={`flex items-center gap-2 px-3 py-2 text-sm font-bold ${expired ? 'bg-danger text-white' : 'bg-amber-pos text-ink'}`}>
          <AlertTriangle size={18} className="shrink-0" />
          <span className="flex-1">{expired ? 'انتهى اشتراك برو، والنسخة المجانية بحدودها مفعّلة الآن.' : `ينتهي اشتراكك خلال ${left} ${left === 1 ? 'يوم' : 'أيام'}.`}</span>
          <button onClick={renew} className="flex shrink-0 items-center gap-1 rounded-lg bg-white/90 px-2.5 py-1 text-xs text-ink"><MessageCircle size={14} /> تجديد عبر WhatsApp</button>
          {expired && branch && <button onClick={() => setUpgrade(true)} className="shrink-0 rounded-lg bg-white/90 px-2.5 py-1 text-xs text-ink">كود</button>}
        </div>
      )}
      {list.map((b) => (
        <div key={b.id} className={`flex items-center gap-2 px-3 py-2 text-sm font-medium ${b.kind === 'warn' ? 'bg-amber-pos/25 text-[#6B4500]' : 'bg-brand-soft text-brand-dark'}`}>
          <Megaphone size={16} className="shrink-0" /><span className="flex-1">{b.message}</span>
          <button onClick={() => dismiss(b.id)} aria-label="إخفاء" className="shrink-0 p-1"><X size={16} /></button>
        </div>
      ))}
      {upgrade && <UpgradeModal onClose={() => setUpgrade(false)} />}
    </div>
  )
}
