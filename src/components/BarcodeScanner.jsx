import { useEffect, useRef, useState } from 'react'
import { Html5Qrcode, Html5QrcodeSupportedFormats as F } from 'html5-qrcode'
import Modal from './Modal'

const FORMATS = [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.CODE_128, F.CODE_39, F.ITF, F.QR_CODE]

/** يبقى مفتوحًا لمسح عدة منتجات متتالية؛ يتجاهل نفس الباركود خلال 1.5 ثانية */
export default function BarcodeScanner({ onScan, onClose }) {
  const [error, setError] = useState('')
  const last = useRef({ code: '', at: 0 })
  const onScanRef = useRef(onScan)
  onScanRef.current = onScan

  useEffect(() => {
    const scanner = new Html5Qrcode('scanner-region', {
      formatsToSupport: FORMATS,
      verbose: false,
      experimentalFeatures: { useBarCodeDetectorIfSupported: true },
    })
    const started = scanner
      .start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 260, height: 150 } },
        (code) => {
          const now = Date.now()
          if (code === last.current.code && now - last.current.at < 1500) return
          last.current = { code, at: now }
          onScanRef.current(code)
        },
        () => {}
      )
      .catch(() => setError('تعذّر فتح الكاميرا. تأكد من منح الإذن، ومن أن الموقع يعمل عبر HTTPS.'))

    return () => {
      started.then(() => scanner.stop()).then(() => scanner.clear()).catch(() => {})
    }
  }, [])

  return (
    <Modal title="مسح الباركود" onClose={onClose}>
      <div id="scanner-region" className="overflow-hidden rounded-2xl bg-ink" style={{ minHeight: 240 }} />
      {error ? <p className="mt-3 text-sm font-medium text-danger">{error}</p> : <p className="mt-3 text-center text-sm text-ink-soft">وجّه الكاميرا نحو الباركود</p>}
    </Modal>
  )
}
