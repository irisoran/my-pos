// عدّل هذه القيم (أو ضعها في .env) قبل النشر على Google Play
export const APP_NAME = 'نقطة البيع'
export const SUPPORT_EMAIL = import.meta.env.VITE_SUPPORT_EMAIL || 'support@example.com'
export const SUPPORT_WHATSAPP = import.meta.env.VITE_SUPPORT_WHATSAPP || '' // مثال: 213770000000
export const OWNER_EMAIL = (import.meta.env.VITE_OWNER_EMAIL || 'irisoran744@gmail.com').toLowerCase()

// حدود النسخة المجانية بعد انتهاء التجربة (المفروض منها في قاعدة البيانات: المنتجات والزبائن والفروع والكاشير والفواتير اليومية)
export const FREE_LIMITS = { products: 30, invoicesPerDay: 25, customers: 20, creditPerCustomer: 10000, branches: 1, cashiers: 1, ledgerEntries: 5 }

export const TRIAL_DAYS = 7
export const PLANS = [
  { days: 30, label: 'شهر', price: 2500, tag: 'ابدأ بخفّة', save: 0 },
  { days: 90, label: '3 أشهر', price: 6500, tag: 'وفّر 1,000 دج', save: 1000 },
  { days: 180, label: '6 أشهر', price: 11500, tag: 'الأكثر طلبًا · وفّر 3,500 دج', save: 3500, popular: true },
  { days: 365, label: 'سنة كاملة', price: 19900, tag: 'أفضل قيمة · وفّر 10,100 دج', save: 10100, best: true },
]
