/** كاتب PDF بسيط جدًا: كل صفحة = صورة JPEG بملء الصفحة (بدون أي مكتبة خارجية) */
export function buildPdf(pages) {
  const enc = new TextEncoder()
  const chunks = []
  const offsets = []
  let len = 0
  const push = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; chunks.push(b); len += b.length }
  const obj = (n, body) => { offsets[n] = len; push(`${n} 0 obj\n${body}\nendobj\n`) }

  push('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n')
  const kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>')
  obj(2, `<< /Type /Pages /Count ${pages.length} /Kids [${kids}] >>`)

  pages.forEach((p, i) => {
    const pg = 3 + i * 3
    const ct = pg + 1
    const im = pg + 2
    const W = p.wPt.toFixed(2)
    const H = p.hPt.toFixed(2)
    obj(pg, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 ${im} 0 R >> >> /Contents ${ct} 0 R >>`)
    const content = `q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`
    obj(ct, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`)
    offsets[im] = len
    push(`${im} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.wPx} /Height ${p.hPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`)
    push(p.jpeg)
    push('\nendstream\nendobj\n')
  })

  const count = 3 + pages.length * 3
  const xref = len
  let x = `xref\n0 ${count}\n0000000000 65535 f \n`
  for (let n = 1; n < count; n++) x += `${String(offsets[n]).padStart(10, '0')} 00000 n \n`
  push(x)
  push(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`)

  const out = new Uint8Array(len)
  let o = 0
  for (const c of chunks) { out.set(c, o); o += c.length }
  return out
}

/** يشارك الملف (قائمة المشاركة في الهاتف) أو ينزّله */
export async function shareOrDownload(bytes, filename, mime = 'application/pdf') {
  const file = new File([bytes], filename, { type: mime })
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: filename }); return 'shared' } catch (e) { if (e?.name === 'AbortError') return 'cancelled' }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url; a.download = filename
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
  return 'downloaded'
}
