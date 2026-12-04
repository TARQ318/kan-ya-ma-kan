# النشر: اللي يسويه صاحب المشروع بنفسه

> هالخطوات تحتاج حساباتك أنت (فلوس، أو تسجيل دخول، أو موافقة على شروط)، فما أقدر أسويها عنك.
> **لا ترسل أي سر في المحادثة.** كل قيمة سرية مكانها لوحة Vercel أو `.env.local` بس.

## 1. قاعدة بيانات للموقع الحقيقي (Neon) ✅ موجودة
- مشروع «كان يا ما كان» في Neon (منطقة Ohio) **جديد وفاضي**، وفرعه الأساسي اسمه `production`. هذا قاعدة الموقع الحقيقي. (تأكدنا 2026-12-03: 0 جداول.)
- التطوير والاختبارات يبقون على القاعدة القديمة اللي في `DATABASE_URL` بـ `.env.local`، وهي في مشروع Neon ثاني. لا تغيّرها.
- فرع `development` في المشروع الجديد ما نحتاجه، يقدر ينتهي أو ينحذف.
- **قبل ما تستخدمه:** Roles ← `neondb_owner` ← **Reset password**، لأن كلمة المرور القديمة انكشفت في المحادثة. بعدها Connect (فرع `production`، Pooled) وانسخ الرابط.
- **عشان أجهّز القاعدة:** حط الرابط في `.env.local` في سطر جديد بهالشكل: `PRODUCTION_DATABASE_URL=...`. التطبيق ما يقرأ هالمتغير أبد، أنا أستخدمه بس وقت التجهيز. وحط نفس الرابط في Vercel باسم `DATABASE_URL`.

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
| `EMAIL_FROM` | بدون دومين: `كان يا ما كان <onboarding@resend.dev>`. مع دومين: `كان يا ما كان <no-reply@دومينك>` |
| `REVALIDATE_SECRET` | سر عشوائي ثاني طوله 32 حرف أو أكثر |

3. خلّ **Git Fork Protection** مفعّل (هو مفعّل من الأصل).
   - نسخ المعاينة (Preview) لكل فرع غير `main` ما تنبني (`ignoreCommand` في `vercel.json`)، لأن المتغيرات للإنتاج بس. بدونها كانت تفشل وتجيك إيميلات «Preview deployment failed». القاعدة تعتمد على اسم الفرع، ولو ما عرفته تبني (أول نسخة منها اعتمدت على `VERCEL_ENV` وأوقفت بناء الموقع الحقيقي بالغلط، 2026-12-05).
4. اضغط Deploy.

## 4. Google (تسجيل الدخول)
من console.cloud.google.com ← Credentials ← نفس OAuth client:
- **Authorized JavaScript origins:** أضف رابط الموقع الحقيقي.
- **Authorized redirect URIs:** أضف `https://<رابط الموقع>/api/auth/callback/google`.
- **Google Auth Platform ← Branding:** أضف رابط الصفحة الرئيسية، و `/privacy`، و `/terms`. وإذا عندك دومين، أضفه في Authorized domains.
- بعدها اضغط **Publish app**.

## 5. Resend (الإيميلات) — مطلوب قبل أول نشر حتى بدون دومين
> الموقع على Vercel يرفض يشتغل بدون `RESEND_API_KEY` (عشان ما ينطلق وإيميلات التحقق خربانة)، فالمفتاح لازم يكون جاهز قبل Deploy.
1. سجّل في resend.com، الخطة المجانية فيها 100 إيميل باليوم. الموقع نفسه يوقف عند 90 باليوم، وما يرسل أكثر من 5 بالساعة لنفس الإيميل.
2. API Keys ← Create (صلاحية Sending access)، وحط المفتاح في Vercel باسم `RESEND_API_KEY`.
3. **بدون دومين:** الإيميلات توصل لإيميلك أنت بس (إيميل حساب Resend)، وهذا يكفي للتجربة. **لما تشتري الدومين:** Domains ← Add Domain، وأضف سجلات DNS اللي يعطيك إياها في Cloudflare، وغيّر `EMAIL_FROM` في Vercel.

## 6. أسرار انكشفت في المحادثة (2026-12-03): غيّرها قبل النشر
- **كلمة مرور Neon للمشروع الجديد:** Reset password (الخطوة 1).
- **`GOOGLE_CLIENT_SECRET`:** من Google Cloud ← Credentials ← OAuth client ← Add secret، وبعدين احذف السر القديم. حط الجديد في `.env.local` وفي Vercel.
- **كلمة مرور Neon للقاعدة القديمة (التطوير):** يفضّل تسوي لها Reset بعد، وتحدّث `DATABASE_URL` في `.env.local`.
- **`BETTER_AUTH_SECRET` و `REVALIDATE_SECRET` للإنتاج:** تكون أسرار جديدة ما تشبه حق التطوير.

## 7. فحوصات بعد أول نشر (من الفحص الأمني)
- ✅ **عنوان الزائر (2026-12-04):** Vercel يتجاهل `X-Forwarded-For` المزيّف. 7 محاولات بعناوين مختلفة، والسادسة انرفضت 429.
- **Neon:** شيّك على حدود الخطة المجانية (ساعات التشغيل، ووش يصير لو خلصت).
- **Vercel Firewall:** فعّل الحماية الأساسية من الطلبات الكثيرة لو كانت متاحة في الخطة المجانية.
