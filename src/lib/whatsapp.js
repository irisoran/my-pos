import { money, num, dateTime } from './format'
import { PAY_LABELS } from './payments'

/** يحوّل رقمًا جزائريًا (0770…، +213770…، 770…) إلى الصيغة الدولية بدون + */
export function normalizeDZPhone(raw) {
  let d = String(raw || '').replace(/\D/g, '')
  if (d.startsWith('00')) d = d.slice(2)
  if (d.startsWith('213')) return d.length >= 12 ? d : ''
  if (d.startsWith('0')) d = d.slice(1)
  return /^[567]\d{8}$/.test(d) ? `213${d}` : ''
}

export const waLink = (phone, text) => `https://wa.me/${phone}?text=${encodeURIComponent(text)}`

export function openWhatsApp(rawPhone, text) {
  const phone = normalizeDZPhone(rawPhone)
  if (!phone) return false
  window.open(waLink(phone, text), '_blank', 'noopener')
  return true
}

export function receiptText(r) {
  const cur = r.currency || 'دج'
  const lines = r.items.map((i) => `• ${num(i.quantity)} × ${i.name} = ${num(i.total)} ${cur}`)
  const out = [`🧾 *${r.store}*`, `فاتورة رقم ${r.ref}`, ...(r.ticket ? [`الطلب: ${r.ticket}`] : []), dateTime(r.date), '──────────', ...lines, '──────────']
  if (r.discount > 0) out.push(`الخصم: - ${money(r.discount, cur)}`)
  if (r.pointsDiscount > 0) out.push(`خصم النقاط: - ${money(r.pointsDiscount, cur)}`)
  if (r.tax > 0) out.push(`الضريبة: ${money(r.tax, cur)}`)
  out.push(`*الإجمالي: ${money(r.total, cur)}*`, `طريقة الدفع: ${PAY_LABELS[r.method] || r.method}`)
  if (r.method === 'credit' && r.total - r.paid > 0) out.push(`المتبقي (آجل): ${money(r.total - r.paid, cur)}`)
  if (r.pointsEarned > 0) out.push(`نقاط الولاء المكتسبة: ${r.pointsEarned}`)
  out.push('', r.footer || 'شكرًا لزيارتكم 🙏')
  return out.join('\n')
}

export function debtText({ store, name, balance, currency = 'دج' }) {
  return `السلام عليكم ${name} 👋\nنذكّركم بأن رصيدكم المستحق لدى *${store}* هو *${money(balance, currency)}*.\nنرجو التسديد في أقرب فرصة. شكرًا لتعاملكم 🙏`
}

/** ملخص قصير للفاتورة (سطر واحد تقريبًا) */
export function receiptSummaryText(r) {
  const cur = r.currency || 'دج'
  return `🧾 *${r.store}* — فاتورة ${r.ref}\n${r.items.length} صنف · *الإجمالي: ${money(r.total, cur)}*\nالدفع: ${PAY_LABELS[r.method] || r.method}\nشكرًا لثقتكم 🙏`
}

/** كشف حساب دين: entries = [{date, label, amount (+دين / −دفعة)}] */
export function debtStatementText({ store, name, balance, entries, currency = 'دج' }) {
  const lines = entries.map((e) => `${e.amount > 0 ? '🔺' : '✅'} ${dateTime(e.date).split(' ')[0]} · ${e.label}: ${money(Math.abs(e.amount), currency)}`)
  return [`السلام عليكم ${name} 👋`, `كشف حسابكم لدى *${store}*:`, ...lines, '──────────', `*الرصيد المستحق: ${money(balance, currency)}*`, 'شكرًا لتعاملكم 🙏'].join('\n')
}
