# النشر: اللي يسويه صاحب المشروع بنفسه

> هالخطوات تحتاج حساباتك أنت (فلوس، أو تسجيل دخول، أو موافقة على شروط)، فما أقدر أسويها عنك.
> **لا ترسل أي سر في المحادثة.** كل قيمة سرية مكانها لوحة Vercel أو `.env.local` بس.

## 1. قاعدة بيانات للموقع الحقيقي (Neon)
1. ادخل console.neon.tech، وافتح مشروع «كان يا ما كان».
2. سوّ **فرع جديد** (Branches ← New Branch) واسمه `production`. لا تستخدم فرع التطوير اللي تشتغل عليه الاختبارات.
3. انسخ رابط الاتصال من **Connect**. اختر **Pooled connection**، لأنه أنسب لـ Vercel.
4. هالرابط يروح لـ Vercel في الخطوة 3 بس. لا تحطه في المحادثة.
5. بعدها قولي «جاهز»، وأنا أجهّز القاعدة الجديدة: الجداول، والأقسام والمؤلفين، والكتب الـ 22.

## 2. الدومين (اختياري للبداية، وضروري قبل الإطلاق للعامة)
- **بدون دومين:** الموقع يشتغل على `kan-ya-ma-kan.vercel.app` مجانًا. لكن إيميلات التحقق واسترجاع كلمة المرور ما توصل إلا لإيميلك أنت، لأن Resend يطلب دومين تملكه.
- **مع دومين:** من dash.cloudflare.com ← Domain Registration ← Register Domains. تقريبًا 10-11$ بالسنة لـ `.com`، والتجديد بنفس السعر.

## 3. Vercel
1. vercel.com ← Add New ← Project ← استورد `kan-ya-ma-kan` من GitHub. لا تلمس مشروع habit-tracker.
2. في **Environment Variables** حط هالقيم، وكلها لبيئة **Production** بس:

| المتغير | القيمة |
|---|---|
| `DATABASE_URL` | رابط فرع `production` من Neon (الخطوة 1) |
| `BETTER_AUTH_SECRET` | سر عشوائي طوله 32 حرف أو أكثر (أعطيك أمر يولّده على جهازك) |
| `BETTER_AUTH_URL` | رابط الموقع ويبدأ بـ `https://` (مثلًا `https://kan-ya-ma-kan.vercel.app`) |
| `GOOGLE_CLIENT_ID` و `GOOGLE_CLIENT_SECRET` | من Google Cloud، نفس اللي في `.env.local` |
| `EMAIL_TRANSPORT` | `resend` |
| `RESEND_API_KEY` | من حساب Resend (الخطوة 5) |
| `EMAIL_FROM` | مثلًا `كان يا ما كان <no-reply@دومينك>` |
| `REVALIDATE_SECRET` | سر عشوائي ثاني طوله 32 حرف أو أكثر |

3. خلّ **Git Fork Protection** مفعّل (هو مفعّل من الأصل).
4. اضغط Deploy.

## 4. Google (تسجيل الدخول)
من console.cloud.google.com ← Credentials ← نفس OAuth client:
- **Authorized JavaScript origins:** أضف رابط الموقع الحقيقي.
- **Authorized redirect URIs:** أضف `https://<رابط الموقع>/api/auth/callback/google`.
- **Google Auth Platform ← Branding:** أضف رابط الصفحة الرئيسية، و `/privacy`، و `/terms`. وإذا عندك دومين، أضفه في Authorized domains.
- بعدها اضغط **Publish app**.

## 5. Resend (الإيميلات)
1. سجّل في resend.com، الخطة المجانية فيها 100 إيميل باليوم. الموقع نفسه يوقف عند 90 باليوم، وما يرسل أكثر من 5 بالساعة لنفس الإيميل.
2. Domains ← Add Domain، وأضف سجلات DNS اللي يعطيك إياها في Cloudflare.
3. API Keys ← Create، وحط المفتاح في Vercel باسم `RESEND_API_KEY`.

## 6. فحوصات بعد أول نشر (من الفحص الأمني)
- **عنوان الزائر:** نتأكد إن Vercel يستبدل هيدر `X-Forwarded-For` اللي يرسله المتصفح، لأن حد محاولات الدخول يعتمد عليه. أنا أسوي الفحص لو أعطيتني رابط الموقع، ويكفي طلب واحد.
- **Neon:** شيّك على حدود الخطة المجانية (ساعات التشغيل، ووش يصير لو خلصت).
- **Vercel Firewall:** فعّل الحماية الأساسية من الطلبات الكثيرة لو كانت متاحة في الخطة المجانية.
