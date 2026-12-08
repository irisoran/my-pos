import { useState } from 'react'
import { Sparkles, Check, KeyRound, Crown } from 'lucide-react'
import Modal from './Modal'
import { supabase } from '../lib/supabase'
import { must } from '../lib/admin'
import { useCatalog } from '../store/useCatalog'
import { useSession } from '../store/useSession'
import { toast } from '../store/useToast'
import { PLANS, FREE_LIMITS, TRIAL_DAYS } from '../lib/config'
import { contactSupport } from '../lib/support'
import { num } from '../lib/format'

const monthly = (p) => Math.round(p.price / (p.days / 30))

export default function UpgradeModal({ onClose, reason }) {
  const store = useCatalog((s) => s.settings.store_name)
  const cur = useCatalog((s) => s.settings.currency)
  const branch = useSession((s) => s.branch)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  const subscribe = async (p) => {
    const { data } = await supabase.auth.getSession()
    contactSupport(`السلام عليكم، أرغب في الاشتراك في باقة برو (${p.label}) بسعر ${num(p.price)} ${cur} لمتجري «${store}».\nالبريد: ${data.session?.user.email || ''}\nأرجو إرسال كود التفعيل بعد الدفع.`, 'اشتراك برو')
  }

  const redeem = async () => {
    setBusy(true); setMsg('')
    try {
      const r = must(await supabase.rpc('redeem_code', { p_code: code }))
      if (r.ok) {
        toast(`تم التفعيل ✓ حتى ${new Date(r.expires).toLocaleDateString('ar-DZ')}`, 'success')
        if (branch) await useCatalog.getState().load(branch.id)
        onClose()
      } else if (r.reason === 'locked') setMsg(`تم قفل الإدخال بعد محاولات خاطئة. حاول بعد ${r.minutes} دقيقة.`)
      else if (r.reason === 'forbidden') setMsg('تفعيل الكود من صلاحية المدير العام فقط.')
      else setMsg(`الكود غير صحيح أو مستعمل. المحاولات المتبقية: ${r.left}`)
    } catch (e) { setMsg(e.message || 'تعذّر الاتصال، حاول لاحقًا') }
    finally { setBusy(false) }
  }

  return (
    <Modal wide title="الترقية إلى برو" onClose={onClose}>
      <div className="space-y-4 pb-3">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-pos/20 text-[#8A5A00]"><Crown /></div>
          <div>
            <p className="text-lg font-bold">اشتغل بلا حدود، وزيد في مبيعاتك</p>
            <p className="text-sm text-ink-soft">منتجات وفواتير وفروع وكاشيرات بلا قيود، وتقارير كاملة، وصندوق Z مفصّل.</p>
          </div>
        </div>
        {reason && <p className="rounded-xl bg-amber-pos/15 p-3 text-sm font-medium text-[#8A5A00]">{reason}</p>}

        <div className="grid grid-cols-2 gap-2.5">
          {PLANS.map((p) => (
            <button key={p.days} onClick={() => subscribe(p)} className={`relative rounded-2xl border-2 p-3 text-start active:scale-[.98] ${p.best ? 'border-brand bg-brand-soft' : p.popular ? 'border-amber-pos bg-amber-pos/10' : 'border-line bg-white'}`}>
              {(p.best || p.popular) && <span className={`absolute -top-2.5 end-3 rounded-full px-2 py-0.5 text-[10px] font-bold text-white ${p.best ? 'bg-brand' : 'bg-amber-pos'}`}>{p.best ? 'أفضل قيمة' : 'الأكثر طلبًا'}</span>}
              <p className="font-bold">{p.label}</p>
              <p className="text-2xl font-bold text-brand-dark">{num(p.price)} <span className="text-sm">{cur}</span></p>
              <p className="text-xs text-ink-soft">≈ {num(monthly(p))} {cur} / شهر</p>
              <p className="mt-1 text-xs font-bold text-[#8A5A00]">{p.tag}</p>
              {p.days === 365 && <p className="text-xs text-ink-soft">أقل من 55 {cur} في اليوم</p>}
            </button>
          ))}
        </div>
        <p className="text-center text-xs text-ink-mute">اختر الباقة ← تواصل معنا عبر واتساب ← ادفع بـ BaridiMob أو CCP أو الذهبية ← يصلك كود التفعيل</p>

        <section className="rounded-2xl border border-line bg-paper p-3">
          <p className="mb-2 flex items-center gap-2 font-bold"><KeyRound size={18} /> عندي كود تفعيل</p>
          <div className="flex gap-2">
            <input dir="ltr" className="field text-center font-mono tracking-wider" placeholder="XXXX-XXXX-XXXX-XXXX" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
            <button className="btn-primary px-5" disabled={busy || code.replace(/[^A-Z0-9]/gi, '').length < 12} onClick={redeem}>{busy ? '…' : 'تفعيل'}</button>
          </div>
          {msg && <p className="mt-2 text-sm font-medium text-danger">{msg}</p>}
        </section>

        <section className="grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-2xl border border-line p-3">
            <p className="mb-1 font-bold">المجانية (بعد {TRIAL_DAYS} أيام تجربة)</p>
            <ul className="space-y-1 text-ink-soft">
              {[`${FREE_LIMITS.products} منتجًا`, `${FREE_LIMITS.invoicesPerDay} فاتورة يوميًا`, `${FREE_LIMITS.customers} زبونًا`, 'فرع وكاشير واحد', 'مبيعات اليوم فقط', 'Z مبسّط'].map((t) => <li key={t}>• {t}</li>)}
            </ul>
          </div>
          <div className="rounded-2xl border-2 border-brand bg-brand-soft p-3">
            <p className="mb-1 flex items-center gap-1 font-bold"><Sparkles size={15} /> برو</p>
            <ul className="space-y-1">
              {['كل شيء بلا حدود', 'سجل وتقارير كاملة', 'Z مفصّل + تصدير', 'فروع وكاشيرات متعددة'].map((t) => <li key={t} className="flex items-center gap-1"><Check size={14} className="text-brand" /> {t}</li>)}
            </ul>
          </div>
        </section>
      </div>
    </Modal>
  )
}
