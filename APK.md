# تحويل المشروع إلى Android APK

> `manifest.json` و `sw.js` **يُولَّدان تلقائيًا** عند `npm run build` داخل مجلد `dist/` (عبر vite-plugin-pwa)،
> مع قائمة الملفات المخزّنة مسبقًا (precache) محسوبة آليًا. لا تكتبهما يدويًا. الإعداد في `vite.config.js`.

## الطريقة A — Capacitor (الموصى بها لأنها تدعم الطباعة)
Web Bluetooth **لا يعمل داخل Android WebView**، لذلك يستعمل المشروع تلقائيًا الإضافة
`@capacitor-community/bluetooth-le` عند التشغيل داخل التطبيق (انظر `src/lib/printer.js`).

```bash
npm install
npm run build
npx cap add android          # مرة واحدة
npm run cap:sync
npm run cap:open             # يفتح Android Studio ← Build ← Build APK(s)
```
في `android/app/src/main/AndroidManifest.xml` أضف داخل `<manifest>`:
```xml
<uses-permission android:name="android.permission.CAMERA" />
<uses-permission android:name="android.permission.BLUETOOTH_SCAN" android:usesPermissionFlags="neverForLocation" />
<uses-permission android:name="android.permission.BLUETOOTH_CONNECT" />
<uses-permission android:name="android.permission.BLUETOOTH" android:maxSdkVersion="30" />
<uses-permission android:name="android.permission.BLUETOOTH_ADMIN" android:maxSdkVersion="30" />
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" android:maxSdkVersion="30" />
<uses-feature android:name="android.hardware.camera" android:required="false" />
```
- الأيقونات: `npx @capacitor/assets generate --android` (ضع أيقونة 1024px في `assets/icon.png`).
- التوقيع للنشر: Build ← Generate Signed Bundle / APK.
- طابعات Bluetooth **Classic (SPP)** لا تدعمها BLE؛ إن كانت طابعتك منها استعمل إضافة مثل
  `capacitor-thermal-printer` وعدّل `sendNative` في `printer.js` فقط.
- تصدير CSV: في WebView قد لا يُحفظ الملف بالرابط المباشر؛ للإنتاج استعمل `@capacitor/filesystem` + `@capacitor/share` داخل `src/lib/csv.js`.

## الطريقة B — PWABuilder / Bubblewrap (TWA)
أسرع، لكنها تفتح الموقع داخل Chrome، فلا تعمل الطباعة الأصلية. تحتاج:
1. نشر المشروع على HTTPS (Netlify / Vercel / Cloudflare Pages).
2. https://www.pwabuilder.com ← أدخل الرابط ← Android ← حمّل الحزمة.
3. ضع ملف `assetlinks.json` الذي يعطيه لك في `public/.well-known/assetlinks.json` وأعد النشر.

## قائمة فحص قبل الإنتاج
- غيّر PIN المدير والكاشير التجريبيين، واحذف بيانات التجربة.
- فعّل HTTPS، وفي Supabase ← Authentication أوقف التسجيل العام (Disable signups).
- جرّب: بيع بدون إنترنت ← أعد الاتصال ← تأكد أن الفاتورة ظهرت في التقارير.

## قائمة Google Play
- Privacy policy URL: `https://دومينك/privacy`
- Data safety: تُجمع بيانات الحساب (بريد)، ومعلومات مالية/معاملات (فواتير)، وجهات اتصال (هواتف زبائن يدخلها التاجر)؛ مشفّرة أثناء النقل؛ يمكن طلب حذفها من التطبيق (الإعدادات ← منطقة الخطر) أو عبر بريد الدعم.
- Account deletion: الرابط نفسه (قسم 7) + الزر داخل التطبيق.
- الأذونات: CAMERA (باركود)، BLUETOOTH_* (الطابعة).
- راجع نص سياسة الخصوصية مع مختص قبل النشر.
