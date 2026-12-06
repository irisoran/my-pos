# نظام نقاط البيع (POS) — المرحلتان 1 و 2

React + Vite + Tailwind + Supabase، PWA يعمل بدون إنترنت.

## التشغيل
1. أنشئ مشروعًا في Supabase ثم شغّل `supabase/schema.sql` في SQL Editor.
2. Authentication ← Users ← Add user: أنشئ حساب "المتجر" (بريد + كلمة مرور) — يفعّل به كل جهاز مرة واحدة.
3. `cp .env.example .env` وضع `VITE_SUPABASE_URL` و `VITE_SUPABASE_ANON_KEY`.
4. `npm install` ثم `npm run dev`.
5. بيانات تجريبية: PIN المدير العام `1234`، الكاشير `1111` (**غيّرها**: `select set_employee_pin('<id>', '<pin جديد>')`).

## المرحلة 2 (لوحة الإدارة والتقارير)
- شغّل ملفات `supabase/phase2/01…11` بالترتيب (كل ملف أقل من 30 سطرًا) بعد المرحلة 1.
- بعد الدخول بـ PIN مدير، يظهر زر لوحة الإدارة في شريط الكاشير. **سجّل الخروج وادخل مجددًا** بعد تشغيل SQL لأن الجلسة القديمة بلا token.
- الصلاحيات تُفرض في قاعدة البيانات (RLS + دوال)، والواجهة فقط تُخفي ما لا يحق للدور.
- التحويل إلى APK: انظر `APK.md`.

## ملاحظات مهمة
- الكاميرا و Web Bluetooth تتطلبان **HTTPS** (أو localhost). للتجربة على الهاتف انشر على Netlify/Vercel/Cloudflare Pages.
- Web Bluetooth يدعم طابعات **BLE** فقط وعلى Chrome (أندرويد/ويندوز/ماك). لا يعمل على iOS، ولا مع طابعات Bluetooth Classic (SPP). في مرحلة APK نضيف مكوّنًا أصليًا يدعم النوعين.
- الفواتير تُحفظ في IndexedDB أولًا ثم تُرفع تلقائيًا (كل 30 ثانية، وعند عودة الاتصال).

## البنية
```
supabase/schema.sql      الجداول + RLS + الدوال (create_sale, login_with_pin, ...)
src/lib/                 supabase, catalog (كاش), sync (طابور الفواتير), printer (ESC/POS), totals, auth
src/store/               zustand: session, cart, catalog, sync, prefs, toast
src/components/          Cart, PaymentModal, BarcodeScanner, CustomerPicker, PinPad, ...
src/pages/               DeviceSetup, BranchLogin, POS
src/pages/admin/         Reports, Products, Inventory, Employees, Settings
```
