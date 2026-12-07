// عدّل هذه القيم (أو ضعها في .env) قبل النشر على Google Play
export const APP_NAME = 'نقطة البيع'
export const SUPPORT_EMAIL = import.meta.env.VITE_SUPPORT_EMAIL || 'support@example.com'
export const SUPPORT_WHATSAPP = import.meta.env.VITE_SUPPORT_WHATSAPP || '' // مثال: 213770000000
export const FREE_LIMITS = { products: 50, branches: 1 } // يجب أن تطابق المشغّل _plan_limit في قاعدة البيانات
