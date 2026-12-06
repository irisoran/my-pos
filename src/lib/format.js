const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100
export const round2 = r2

export const num = (n) => r2(n).toLocaleString('en-US', { maximumFractionDigits: 2 })
export const money = (n, currency = 'دج') => `${num(n)} ${currency}`

export const dateTime = (d) => {
  const x = new Date(d)
  const p = (v) => String(v).padStart(2, '0')
  return `${x.getFullYear()}/${p(x.getMonth() + 1)}/${p(x.getDate())}  ${p(x.getHours())}:${p(x.getMinutes())}`
}

/** رقم إيصال محلي قصير مشتق من UUID الفاتورة */
export const receiptRef = (id) => id.replace(/-/g, '').slice(0, 8).toUpperCase()
