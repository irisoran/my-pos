import { SUPPORT_EMAIL, SUPPORT_WHATSAPP } from './config'
import { waLink } from './whatsapp'

/** يفتح واتساب الدعم (أو البريد إن لم يُضبط رقم) برسالة جاهزة */
export function contactSupport(text, subject = 'نقطة البيع') {
  if (SUPPORT_WHATSAPP) window.open(waLink(SUPPORT_WHATSAPP, text), '_blank', 'noopener')
  else window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`
}
