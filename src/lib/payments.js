export const PAY_LABELS = {
  cash: 'نقدي', card: 'بطاقة', edahabia: 'الذهبية (Edahabia)', cib: 'بطاقة CIB', baridimob: 'BaridiMob', credit: 'آجل',
}
// كل ما ليس نقدًا ولا آجلًا يُعتبر مدفوعًا بالكامل لحظة البيع
export const isCashless = (m) => m !== 'cash' && m !== 'credit'
// طرق تسديد الدين
export const DEBT_METHODS = [['cash', 'نقدي'], ['edahabia', 'الذهبية'], ['cib', 'CIB'], ['baridimob', 'BaridiMob']]

export const NOTES = [200, 500, 1000, 2000]
const CHANGE_DENOMS = [2000, 1000, 500, 200, 100, 50, 20, 10, 5, 1]

/** يفكّ المبلغ المسترجع إلى أوراق وقطع: [[2000,1],[500,1],...] */
export function changeBreakdown(amount) {
  let left = Math.floor(amount)
  const out = []
  for (const d of CHANGE_DENOMS) {
    const n = Math.floor(left / d)
    if (n > 0) { out.push([d, n]); left -= n * d }
  }
  return out
}
