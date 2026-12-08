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

## المرحلة 3 و4 (SaaS + الميزات الجزائرية)
- شغّل `supabase/phase3/01…27` ثم `supabase/phase4/1…7` بالترتيب (الجزء 1 من phase4 وحده أولًا).
- **قبل الجزء 7 (حدود الباقة)** رقِّ حسابك الحالي إلى برو: `update settings set plan='pro', plan_expires_at=null where user_id='<id>';`
- ضع `VITE_SUPPORT_EMAIL` و `VITE_SUPPORT_WHATSAPP` في Vercel (Environment Variables) ثم أعد النشر.
- Supabase ← Authentication ← Providers ← Email: يُنصح بإيقاف «Confirm email» للتسجيل الفوري، وإيقاف أي تسجيل عام غير مرغوب.
- صفحة الخصوصية: `https://دومينك/privacy` (ضعه في Play Console ← App content ← Privacy policy و Data deletion).
- `vercel.json` يعيد توجيه المسارات إلى `index.html` ليعمل `/privacy` مباشرة.

## المرحلة 5 (مطاعم ومقاهي وصور)
- شغّل `supabase/phase5/1…6` بالترتيب. الجزء 1 ينشئ حاوية الصور `product-images` (عامة القراءة، والكتابة لمجلد `user_id` فقط).
- الصور تُصغَّر في المتصفح إلى 400×400 (WebP) قبل الرفع.
- شاشة المطبخ: `https://دومينك/kitchen` (تتطلب تفعيل الجهاز بحساب المتجر فقط). فعّل Realtime في Supabase إن لزم: Database ← Replication.
- وضع الزبون يقفله الكاشير ولا يخرج منه إلا برمز PIN لموظف.
- الصندوق: لا بيع قبل فتح الوردية، ويُلزم عدّ النقد عند الإغلاق.

## المرحلة 6 (الباقات والمالك والطاولات)
- شغّل `supabase/phase6/01…11` بالترتيب. **سجّل حساب `irisoran744@gmail.com` في التطبيق أولًا ثم شغّل الجزء 11** (يربط هذا الحساب بلوحة المالك في جدول `app_owner`).
- كل متجر جديد يحصل على 7 أيام برو تلقائيًا، وبعدها تُفرض حدود المجانية (30 منتجًا، 25 فاتورة يوميًا، 20 زبونًا، فرع وكاشير واحد).
- توليد أكواد التفعيل: لوحة الإدارة ← «لوحة المالك» (تظهر لك فقط). التاجر يدخل الكود من نافذة الترقية.
- ضع `VITE_OWNER_EMAIL` إن غيّرت بريد المالك (الواجهة فقط؛ الخادم يعتمد جدول app_owner).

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
