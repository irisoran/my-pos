import { supabase } from './supabase'

const BUCKET = 'product-images'

/** يقصّ الصورة مربعة ويصغّرها (400×400 افتراضيًا) ويحوّلها WebP (أو JPEG إن لم يُدعم) قبل الرفع */
export async function compressImage(file, size = 400, quality = 0.8) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => createImageBitmap(file))
  const side = Math.min(bmp.width, bmp.height)
  const out = Math.min(size, side)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = out
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, out, out)
  ctx.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, out, out)
  bmp.close?.()
  let blob = await new Promise((r) => canvas.toBlob(r, 'image/webp', quality))
  if (!blob || blob.type !== 'image/webp') blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', quality))
  return { blob, ext: blob.type === 'image/webp' ? 'webp' : 'jpg' }
}

/** يرفع إلى مجلد المتجر (اسمه = user_id) ويرجع الرابط العام */
export async function uploadProductImage(blob, ext) {
  const { data } = await supabase.auth.getSession()
  const uid = data.session?.user?.id
  if (!uid) throw new Error('انتهت جلسة المتجر، سجّل الدخول مجددًا')
  const path = `${uid}/${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: blob.type, cacheControl: '31536000' })
  if (error) throw error
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}

export async function removeImageByUrl(url) {
  const i = url ? url.indexOf(`/${BUCKET}/`) : -1
  if (i < 0) return
  const path = decodeURIComponent(url.slice(i + BUCKET.length + 2).split('?')[0])
  await supabase.storage.from(BUCKET).remove([path]).catch(() => {})
}

/** يحذف كل صور المتجر (قبل حذف الحساب) */
export async function removeAllImages() {
  const { data } = await supabase.auth.getSession()
  const uid = data.session?.user?.id
  if (!uid) return
  for (let n = 0; n < 50; n++) {
    const { data: files, error } = await supabase.storage.from(BUCKET).list(uid, { limit: 100 })
    if (error || !files?.length) break
    const { error: e2 } = await supabase.storage.from(BUCKET).remove(files.map((f) => `${uid}/${f.name}`))
    if (e2) break
  }
}
