let ctx

/** نغمة قصيرة (Web Audio) + اهتزاز اختياري */
export function beep(freq = 880, ms = 90, type = 'sine', vol = 0.08) {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)()
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = type
    o.frequency.value = freq
    g.gain.value = vol
    o.connect(g).connect(ctx.destination)
    o.start()
    o.stop(ctx.currentTime + ms / 1000)
  } catch { /* الصوت اختياري */ }
}

const vib = (p) => { if (navigator.vibrate) navigator.vibrate(p) }

/** نجاح مسح الباركود: نقرة قصيرة حادّة */
export const beepScan = () => { beep(1800, 70, 'sine', 0.1); vib(25) }
/** تحذير: نفاد المخزون — نغمتان متوسطتان */
export const beepWarn = () => { beep(620, 150, 'triangle', 0.12); setTimeout(() => beep(520, 220, 'triangle', 0.12), 190); vib([60, 40, 60]) }
/** خطأ: المنتج غير موجود — صوت غليظ طويل */
export const beepError = () => { beep(180, 420, 'square', 0.07); vib(220) }
