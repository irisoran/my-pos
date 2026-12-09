// ترميز EAN-13 / EAN-8 (الجداول القياسية)
const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011']
const G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111']
const R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100']
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL']

/** رقم التحقق: يُحسب من أول (طول-1) رقمًا */
export function checkDigit(body) {
  let s = 0
  const n = body.length
  for (let i = 0; i < n; i++) s += Number(body[n - 1 - i]) * (i % 2 === 0 ? 3 : 1)
  return (10 - (s % 10)) % 10
}

export const isEan13 = (c) => /^\d{13}$/.test(c) && checkDigit(c.slice(0, 12)) === Number(c[12])
export const isEan8 = (c) => /^\d{8}$/.test(c) && checkDigit(c.slice(0, 7)) === Number(c[7])

/** باركود داخلي للمحل: البادئة 200–299 محجوزة للاستعمال الداخلي في EAN-13 */
export function randomInternalEan() {
  let d = '200'
  for (let i = 0; i < 9; i++) d += Math.floor(Math.random() * 10)
  return d + checkDigit(d)
}

/** يرجع {type, code} للرسم، أو null إن كان الباركود غير مدعوم (UPC-A يُحوَّل إلى EAN-13 بصفر أمامي) */
export function printableBarcode(raw) {
  const c = String(raw || '').trim()
  if (/^\d{12}$/.test(c) && isEan13(`0${c}`)) return { type: 'ean13', code: `0${c}` }
  if (isEan13(c)) return { type: 'ean13', code: c }
  if (isEan8(c)) return { type: 'ean8', code: c }
  return null
}

/** سلسلة الوحدات (0/1) */
export function modules({ type, code }) {
  if (type === 'ean8') {
    return '101' + code.slice(0, 4).split('').map((d) => L[d]).join('') + '01010' + code.slice(4).split('').map((d) => R[d]).join('') + '101'
  }
  const par = PARITY[Number(code[0])]
  const left = code.slice(1, 7).split('').map((d, i) => (par[i] === 'L' ? L[d] : G[d])).join('')
  const right = code.slice(7).split('').map((d) => R[d]).join('')
  return '101' + left + '01010' + right + '101'
}

/** يرسم الباركود على Canvas داخل المستطيل (x,y,w,h) مع الأرقام تحته */
export function drawBarcode(ctx, bc, x, y, w, h, fontPx) {
  const m = modules(bc)
  const quiet = bc.type === 'ean13' ? 11 : 7
  const mw = Math.max(1, Math.floor(w / (m.length + quiet * 2)))
  const total = m.length * mw
  const x0 = Math.round(x + (w - total) / 2)
  const textH = Math.round(fontPx * 1.15)
  const barH = h - textH
  ctx.fillStyle = '#000'
  const guard = (i) => (i < 3 || i >= m.length - 3 || (bc.type === 'ean13' ? i >= 45 && i < 50 : i >= 31 && i < 36))
  for (let i = 0; i < m.length; i++) {
    if (m[i] === '1') ctx.fillRect(x0 + i * mw, y, mw, guard(i) ? barH + Math.round(textH * 0.4) : barH)
  }
  ctx.font = `${fontPx}px monospace`
  ctx.textBaseline = 'top'
  ctx.textAlign = 'center'
  ctx.direction = 'ltr'
  const ty = y + barH + 2
  if (bc.type === 'ean13') {
    ctx.fillText(bc.code[0], x0 - mw * 5, ty)
    ctx.fillText(bc.code.slice(1, 7), x0 + mw * (3 + 21), ty)
    ctx.fillText(bc.code.slice(7), x0 + mw * (50 + 21), ty)
  } else {
    ctx.fillText(bc.code.slice(0, 4), x0 + mw * (3 + 14), ty)
    ctx.fillText(bc.code.slice(4), x0 + mw * (36 + 14), ty)
  }
}
