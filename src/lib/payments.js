export const PAY_LABELS = {
  cash: 'نقدي', card: 'بطاقة', edahabia: 'الذهبية (Edahabia)', cib: 'بطاقة CIB', baridimob: 'BaridiMob', credit: 'آجل',
}
// كل ما ليس نقدًا ولا آجلًا يُعتبر مدفوعًا بالكامل لحظة البيع
export const isCashless = (m) => m !== 'cash' && m !== 'credit'
// طرق تسديد الدين
export const DEBT_METHODS = [['cash', 'نقدي'], ['edahabia', 'الذهبية'], ['cib', 'CIB'], ['baridimob', 'BaridiMob']]
