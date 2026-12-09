import { printableBarcode, drawBarcode } from './ean13'
import { buildPdf } from './pdf'
import { money } from './format'

const PT = 72 / 25.4 // نقطة لكل مم

/** تخطيطات الطباعة: ورق A4 لاصق/عادي أو ملصق حراري صغير */
export const LAYOUTS = {
  a4_24: { name: 'A4 — 24 ملصقًا (70×37 مم)', page: [210, 297], cols: 3, rows: 8, w: 70, h: 37, px: 10 },
  a4_40: { name: 'A4 — 40 ملصقًا (52.5×29.7 مم)', page: [210, 297], cols: 4, rows: 10, w: 52.5, h: 29.7, px: 10 },
  roll_50x30: { name: 'ملصق حراري 50×30 مم', page: [50, 30], cols: 1, rows: 1, w: 50, h: 30, px: 12 },
  roll_40x25: { name: 'ملصق حراري 40×25 مم', page: [40, 25], cols: 1, rows: 1, w: 40, h: 25, px: 14 },
}

const FONT = 'Tajawal, Tahoma, Arial, sans-serif'

function fitLines(ctx, text, maxW, maxLines, size, bold) {
  for (let s = size; s >= size * 0.6; s -= 1) {
    ctx.font = `${bold ? 700 : 400} ${s}px ${FONT}`
    const words = String(text).split(/\s+/)
    const lines = []
    let line = ''
    for (const w of words) {
      const t = line ? `${line} ${w}` : w
      if (ctx.measureText(t).width <= maxW || !line) line = t
      else { lines.push(line); line = w }
    }
    if (line) lines.push(line)
    if (lines.length <= maxLines && lines.every((l) => ctx.measureText(l).width <= maxW)) return { lines, size: s }
  }
  // لا يتسع: نقصّ مع …
  ctx.font = `${bold ? 700 : 400} ${size * 0.6}px ${FONT}`
  let t = String(text)
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxW) t = t.slice(0, -1)
  return { lines: [`${t}…`], size: size * 0.6 }
}

function drawLabel(ctx, x, y, w, h, item, cur, px) {
  const pad = Math.round(1.6 * px)
  const innerW = w - pad * 2
  ctx.fillStyle = '#000'
  ctx.textAlign = 'center'
  ctx.direction = 'rtl'
  ctx.textBaseline = 'top'
  let cy = y + pad
  const name = fitLines(ctx, item.name, innerW, 2, Math.round(h * 0.15), true)
  ctx.font = `700 ${name.size}px ${FONT}`
  for (const l of name.lines) { ctx.fillText(l, x + w / 2, cy); cy += Math.round(name.size * 1.2) }
  const priceSize = Math.round(h * 0.2)
  ctx.font = `700 ${priceSize}px ${FONT}`
  ctx.fillText(money(item.price, cur), x + w / 2, cy + 2)
  cy += Math.round(priceSize * 1.25)
  const bc = printableBarcode(item.barcode)
  const bh = y + h - pad - cy
  if (bc && bh > 12) drawBarcode(ctx, bc, x + pad, cy, innerW, bh, Math.max(9, Math.round(h * 0.085)))
}

/** يرسم الصفحات ويرجع PDF كـ Uint8Array. items: [{name, price, barcode, copies}] */
export async function buildLabelsPdf(items, layoutKey, { currency = 'دج', border = true } = {}) {
  try { await document.fonts.load('700 20px Tajawal') } catch { /* خط النظام */ }
  const L = LAYOUTS[layoutKey]
  const labels = items.flatMap((it) => Array.from({ length: Math.max(1, it.copies || 1) }, () => it))
  const per = L.cols * L.rows
  const pages = []
  for (let start = 0; start < labels.length; start += per) {
    const W = Math.round(L.page[0] * L.px)
    const H = Math.round(L.page[1] * L.px)
    const canvas = document.createElement('canvas')
    canvas.width = W; canvas.height = H
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, W, H)
    labels.slice(start, start + per).forEach((it, i) => {
      const c = i % L.cols
      const r = Math.floor(i / L.cols)
      const lw = Math.round(L.w * L.px)
      const lh = Math.round(L.h * L.px)
      const x = c * lw
      const y = r * lh
      drawLabel(ctx, x, y, lw, lh, it, currency, L.px)
      if (border) { ctx.strokeStyle = '#bbb'; ctx.lineWidth = 1; ctx.setLineDash([6, 4]); ctx.strokeRect(x + 0.5, y + 0.5, lw - 1, lh - 1); ctx.setLineDash([]) }
    })
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', 0.92))
    pages.push({ jpeg: new Uint8Array(await blob.arrayBuffer()), wPx: W, hPx: H, wPt: L.page[0] * PT, hPt: L.page[1] * PT })
  }
  return buildPdf(pages)
}
