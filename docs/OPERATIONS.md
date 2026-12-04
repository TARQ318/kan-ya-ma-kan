# تشغيل الموقع ومتابعته (دليل صاحب المشروع)

> الموقع: https://www.readkanyamakan.com · آخر تحديث: 2026-12-05
> لوحة الأدمن داخل الموقع (`/admin`) فاضية حاليًا، وهي المرحلة 4 بعد الإطلاق. لين ذاك الوقت، تتابع كل شي من لوحات الخدمات تحت.

## وين تشوف وش
| تبي تشوف | المكان |
|---|---|
| **كم زائر، ومن وين، وأي صفحات** | Vercel ← المشروع ← **Analytics** (فعّلها مرة وحدة، مجانية في Hobby) |
| **سرعة الموقع عند الناس فعليًا** | Vercel ← **Speed Insights** (فعّلها مرة وحدة) |
| **أخطاء الموقع** | Vercel ← **Logs** (فلتر Error) |
| **المستخدمين وبياناتهم** | Neon ← مشروع «كان يا ما كان» ← فرع `production` ← **Tables** ← جدول `user` |
| **حجم القاعدة وساعات التشغيل** | Neon ← **Monitoring** و Usage (الحد المجاني حسب آخر تحقق 2026-12-01: 1 جيجا تخزين، و100 ساعة حوسبة بالشهر؛ القاعدة الحين 14 ميجا) |
| **الإيميلات اللي انرسلت، وهل وصلت أو ارتدّت** | Resend ← **Emails** و **Metrics** (الحد: 100 باليوم و3,000 بالشهر، والموقع يوقف نفسه عند 90 باليوم) |
| **الدخول بـ Google** | Google Cloud ← Google Auth Platform ← **Overview** |
| **الدومين والتجديد** | Cloudflare ← Domains ← Registrations (التجديد التلقائي مفعّل، ينتهي 2027-12-04) |

⚠️ **جدول `user` في Neon فيه إيميلات الناس.** لا تصوّره ولا تنسخه لأحد، ولا تعدّل فيه شي بيدك.

## متابعة دورية
**كل أسبوع (5 دقايق):**
1. Vercel ← Logs: فيه أخطاء حمراء كثيرة؟ أرسلها لي.
2. Resend ← Emails: فيه إيميلات **Bounced** أو **Complained** كثيرة؟
3. Vercel ← Analytics: كم زائر، وأي كتاب أكثر قراءة.

**كل شهر:**
1. Neon ← Usage: ساعات الحوسبة قريبة من 100؟ (لو قربت، الموقع يوقف لين أول الشهر الجاي.)
2. Vercel ← Usage: قريب من حد النقل 100 جيجا؟
3. `npm audit` والتحديثات الأمنية (أنا أسويها لو طلبت).

**كل سنة:**
- تجديد الدومين (تلقائي، بس تأكد إن البطاقة ما انتهت).
- Google: لو ما أحد دخل بـ Google 6 شهور، Google يحذف الـ client. Overview ينبّهك.

## لو صار شي
| المشكلة | وش تسوي |
|---|---|
| الموقع ما يفتح | Vercel ← Deployments: آخر نشر أحمر؟ اضغط على آخر نشر **أخضر** ← ⋯ ← **Promote to Production** (يرجّع النسخة اللي قبل). |
| الإيميلات ما توصل | Resend ← Domains: الدومين لسا Verified؟ وResend ← Emails: وش السبب؟ |
| الدخول بـ Google ما يشتغل | Google Cloud ← Clients: الروابط لسا موجودة؟ |
| تحس إن سر انكشف | غيّره في مكانه (Neon أو Google أو Resend)، وحطه في Vercel، وسوّ Redeploy. |

## ترقية حساب لأدمن (لما تجهز لوحة الأدمن)
```powershell
cd C:\web-projects\kan-ya-ma-kan
$env:DATABASE_URL = (Select-String -Path .env.local -Pattern '^PRODUCTION_DATABASE_URL=(.*)$').Matches[0].Groups[1].Value
npx tsx --env-file=.env.local scripts/make-admin.ts your-email@example.com
Remove-Item Env:DATABASE_URL
```

## إضافة كتب جديدة للموقع الحقيقي
اطلبها مني. الطريقة: نضيف الكتاب في `scripts/books/catalog.ts`، ونراجعه على قاعدة التطوير، وبعدها نستورده للإنتاج بـ `DATABASE_URL` الإنتاج و`BETTER_AUTH_URL=https://www.readkanyamakan.com` و`REVALIDATE_SECRET` الإنتاج (`PRODUCTION_REVALIDATE_SECRET` في `.env.local`)، عشان الكتاب يظهر على طول.
