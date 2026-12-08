/**
 * طباعة إيصالات حرارية عبر Bluetooth LE.
 *  - المتصفح/PWA: Web Bluetooth.
 *  - تطبيق Android (Capacitor): الإضافة @capacitor-community/bluetooth-le (لأن WebView لا يدعم Web Bluetooth).
 * العربية على الطابعات الحرارية غير موثوقة بجداول الأحرف، لذلك نرسم الإيصال على Canvas
 * ونرسله كصورة نقطية (ESC/POS GS v 0) فتظهر العربية صحيحة ومتصلة على أي طابعة.
 */
import { money, num, dateTime, receiptRef } from './format'
import { PAY_LABELS } from './payments'

const SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '0000ff00-0000-1000-8000-00805f9b34fb',
  '0000fee7-0000-1000-8000-00805f9b34fb',
  '0000ae30-0000-1000-8000-00805f9b34fb',
]

let device = null          // Web Bluetooth
let characteristic = null
let native = null          // { deviceId, service, char, withResponse, name, connected }

const isNative = () => typeof window !== 'undefined' && !!window.Capacitor?.isNativePlatform?.()
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const ble = () => import('@capacitor-community/bluetooth-le').then((m) => m.BleClient)

export const isBluetoothSupported = () => isNative() || (typeof navigator !== 'undefined' && 'bluetooth' in navigator)
export const printerName = () => (isNative() ? native?.name : device?.name) || null
export const isPrinterConnected = () => (isNative() ? !!native?.connected : !!(device?.gatt?.connected && characteristic))

/* ---------- Web Bluetooth ---------- */
async function openCharacteristic() {
  const server = await device.gatt.connect()
  const services = await server.getPrimaryServices()
  for (const s of services) {
    const chars = await s.getCharacteristics()
    const w = chars.find((c) => c.properties.write || c.properties.writeWithoutResponse)
    if (w) { characteristic = w; return }
  }
  throw new Error('لم يتم العثور على قناة كتابة في الطابعة')
}

async function connectWeb() {
  device = await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: SERVICES })
  device.addEventListener('gattserverdisconnected', () => { characteristic = null })
  await openCharacteristic()
  return device.name
}

async function sendWeb(bytes) {
  if (!device) throw new Error('لم يتم ربط طابعة بعد')
  if (!device.gatt.connected || !characteristic) await openCharacteristic()
  const withResponse = characteristic.properties.write
  const size = withResponse ? 200 : 100
  for (let i = 0; i < bytes.length; i += size) {
    const chunk = bytes.slice(i, i + size)
    if (withResponse) await characteristic.writeValueWithResponse(chunk)
    else { await characteristic.writeValueWithoutResponse(chunk); await sleep(15) }
  }
}

/* ---------- Capacitor (APK) ---------- */
async function connectNative() {
  const BleClient = await ble()
  await BleClient.initialize({ androidNeverForLocation: true })
  const dev = await BleClient.requestDevice({ optionalServices: SERVICES })
  const onDrop = () => { if (native) native.connected = false }
  await BleClient.connect(dev.deviceId, onDrop)
  const services = await BleClient.getServices(dev.deviceId)
  for (const s of services) {
    for (const c of s.characteristics) {
      if (c.properties.write || c.properties.writeWithoutResponse) {
        native = { deviceId: dev.deviceId, service: s.uuid, char: c.uuid, withResponse: !!c.properties.write, name: dev.name || dev.deviceId, connected: true }
        return native.name
      }
    }
  }
  throw new Error('لم يتم العثور على قناة كتابة في الطابعة')
}

async function sendNative(bytes) {
  if (!native) throw new Error('لم يتم ربط طابعة بعد')
  const BleClient = await ble()
  if (!native.connected) {
    await BleClient.connect(native.deviceId, () => { if (native) native.connected = false })
    native.connected = true
  }
  const size = native.withResponse ? 200 : 100
  for (let i = 0; i < bytes.length; i += size) {
    const c = bytes.slice(i, i + size)
    const view = new DataView(c.buffer, c.byteOffset, c.byteLength)
    if (native.withResponse) await BleClient.write(native.deviceId, native.service, native.char, view)
    else { await BleClient.writeWithoutResponse(native.deviceId, native.service, native.char, view); await sleep(15) }
  }
}

export async function connectPrinter() {
  if (!isBluetoothSupported()) throw new Error('المتصفح لا يدعم Web Bluetooth (استخدم Chrome على أندرويد أو الحاسوب)')
  return isNative() ? connectNative() : connectWeb()
}

const send = (bytes) => (isNative() ? sendNative(bytes) : sendWeb(bytes))

/* ------------------------- Canvas → ESC/POS ------------------------- */

export function canvasToEscPos(canvas) {
  const { width, height } = canvas
  const px = canvas.getContext('2d').getImageData(0, 0, width, height).data
  const bpr = Math.ceil(width / 8)
  const parts = [new Uint8Array([0x1b, 0x40])] // تهيئة الطابعة
  const BAND = 128
  for (let y0 = 0; y0 < height; y0 += BAND) {
    const h = Math.min(BAND, height - y0)
    const out = new Uint8Array(8 + bpr * h)
    out.set([0x1d, 0x76, 0x30, 0x00, bpr & 255, bpr >> 8, h & 255, h >> 8])
    for (let row = 0; row < h; row++) {
      for (let x = 0; x < width; x++) {
        const i = ((y0 + row) * width + x) * 4
        const lum = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]
        if (lum < 150) out[8 + row * bpr + (x >> 3)] |= 0x80 >> (x & 7)
      }
    }
    parts.push(out)
  }
  parts.push(new Uint8Array([0x1b, 0x64, 0x04, 0x1d, 0x56, 0x42, 0x00])) // تغذية ورق + قص جزئي
  const total = parts.reduce((s, p) => s + p.length, 0)
  const all = new Uint8Array(total)
  let o = 0
  for (const p of parts) { all.set(p, o); o += p.length }
  return all
}

/* ------------------------- رسم الإيصال ------------------------- */

const FONT = 'Tajawal, Tahoma, Arial, sans-serif'

function wrap(ctx, text, maxW) {
  const words = String(text).split(/\s+/)
  const lines = []
  let line = ''
  for (const w of words) {
    const t = line ? `${line} ${w}` : w
    if (ctx.measureText(t).width <= maxW || !line) line = t
    else { lines.push(line); line = w }
  }
  if (line) lines.push(line)
  return lines
}

/**
 * receipt = { store, branch, ref, date, cashier, customer, items:[{name, quantity, price, total}],
 *             subtotal, discount, pointsDiscount, tax, total, paid, change, method, pointsEarned, footer, currency }
 */
export async function renderReceipt(receipt, paper = '58') {
  try { await Promise.all([document.fonts.load(`700 24px Tajawal`), document.fonts.load(`400 24px Tajawal`)]) } catch { /* خط النظام */ }

  const W = paper === '80' ? 576 : 384
  const k = paper === '80' ? 1.15 : 1
  const pad = 8
  const fs = Math.round(22 * k)
  const lh = Math.round(fs * 1.45)
  const cur = receipt.currency || 'دج'

  // تمريرة أولى لقياس الارتفاع، ثانية للرسم
  const measure = document.createElement('canvas').getContext('2d')
  const build = (ctx, draw) => {
    let y = 6
    const R = W - pad
    const text = (t, { align = 'right', bold = false, size = fs, x } = {}) => {
      ctx.font = `${bold ? 700 : 400} ${size}px ${FONT}`
      ctx.textAlign = align
      ctx.direction = 'rtl'
      const px = x ?? (align === 'center' ? W / 2 : align === 'left' ? pad : R)
      if (draw) ctx.fillText(t, px, y + size)
      y += Math.round(size * 1.45)
    }
    const wrapped = (t, opts = {}) => {
      ctx.font = `${opts.bold ? 700 : 400} ${opts.size || fs}px ${FONT}`
      for (const l of wrap(ctx, t, W - pad * 2)) text(l, opts)
    }
    const row = (label, value, bold = false) => {
      ctx.font = `${bold ? 700 : 400} ${fs}px ${FONT}`
      if (draw) {
        ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.fillText(label, R, y + fs)
        ctx.textAlign = 'left'; ctx.fillText(value, pad, y + fs)
      }
      y += lh
    }
    const rule = () => {
      if (draw) { ctx.setLineDash([6, 4]); ctx.beginPath(); ctx.moveTo(pad, y + 6); ctx.lineTo(W - pad, y + 6); ctx.stroke() }
      y += 14
    }

    wrapped(receipt.store, { align: 'center', bold: true, size: Math.round(fs * 1.4) })
    if (receipt.branch) text(receipt.branch, { align: 'center' })
    rule()
    row('رقم الإيصال', receipt.ref)
    if (receipt.ticket) row('الطلب', receipt.ticket)
    row('التاريخ', dateTime(receipt.date))
    if (receipt.cashier) row('الكاشير', receipt.cashier)
    if (receipt.customer) row('العميل', receipt.customer)
    rule()
    for (const it of receipt.items) {
      wrapped(it.name, { bold: true })
      row(`${num(it.quantity)} × ${num(it.price)}`, num(it.total))
    }
    rule()
    row('المجموع', money(receipt.subtotal, cur))
    if (receipt.discount > 0) row('الخصم', `- ${money(receipt.discount, cur)}`)
    if (receipt.pointsDiscount > 0) row('خصم النقاط', `- ${money(receipt.pointsDiscount, cur)}`)
    if (receipt.tax > 0) row('الضريبة', money(receipt.tax, cur))
    row('الإجمالي', money(receipt.total, cur), true)
    row('طريقة الدفع', PAY_LABELS[receipt.method] || receipt.method)
    if (receipt.method === 'cash') { row('المدفوع', money(receipt.paid, cur)); row('الباقي', money(receipt.change, cur)) }
    if (receipt.method === 'credit' && receipt.total - receipt.paid > 0) row('المتبقي (آجل)', money(receipt.total - receipt.paid, cur))
    if (receipt.pointsEarned > 0) row('نقاط مكتسبة', String(receipt.pointsEarned))
    rule()
    if (receipt.footer) wrapped(receipt.footer, { align: 'center' })
    y += 10
    return y
  }

  const height = build(measure, false)
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = height
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, W, height)
  ctx.fillStyle = '#000'
  ctx.strokeStyle = '#000'
  ctx.lineWidth = 1.5
  build(ctx, true)
  return canvas
}

export async function printReceipt(receipt, paper = '58') {
  const canvas = await renderReceipt(receipt, paper)
  await send(canvasToEscPos(canvas))
}

export async function receiptPreviewURL(receipt, paper = '58') {
  return (await renderReceipt(receipt, paper)).toDataURL('image/png')
}

export const sampleReceipt = (store = 'متجري') => ({
  store, branch: 'اختبار الطابعة', ref: receiptRef(crypto.randomUUID()), date: Date.now(), cashier: 'كاشير',
  items: [{ name: 'منتج تجريبي بعنوان طويل قليلًا', quantity: 2, price: 150, total: 300 }],
  subtotal: 300, discount: 0, pointsDiscount: 0, tax: 0, total: 300, paid: 500, change: 200, method: 'cash',
  pointsEarned: 0, footer: 'شكرًا لزيارتكم', currency: 'دج',
})
