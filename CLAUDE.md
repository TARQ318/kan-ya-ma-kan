@AGENTS.md

# «كان يا ما كان» — تعليمات العمل على المشروع

## ابدأ من هنا في كل جلسة جديدة
1. اقرأ **[docs/PROGRESS.md](docs/PROGRESS.md)**: وين وقفنا، وش ينتظر صاحب المشروع، والخطوة الجاية بالضبط.
2. اقرأ وثيقة التصميم: [docs/superpowers/specs/2026-12-01-kan-ya-ma-kan-design.md](docs/superpowers/specs/2026-12-01-kan-ya-ma-kan-design.md)
3. الخطط التفصيلية لكل مرحلة في `docs/superpowers/plans/`.
4. شيّك `git status` و `git log --oneline -5` والفرع الحالي قبل أي تعديل.

## طريقة العمل مع صاحب المشروع (إلزامية)
- **كل الكلام معه بالعربي** (لهجة سعودية بسيطة). لا تكتب له جمل إنجليزية.
- **خطوة بخطوة:** بعد كل خطوة اعرض عليه وش صار، وانتظر «كمّل» أو ملاحظاته قبل الخطوة اللي بعدها.
- قارن قرارات التصميم والميزات بأشهر وأفضل المواقع (Goodreads، Kindle، Duolingo، Storytel…) واذكر كيف الميزة تخلي المستخدم يرجع.
- الهدف: موقع حقيقي يستخدمه الناس + مشروع Full-stack قوي في السيرة الذاتية.
- لا تنشر ولا تدمج في `main` بدون موافقة صريحة منه.
- لا تطلب منه يرسل أسرار (روابط قواعد البيانات، مفاتيح) في المحادثة؛ مكانها `.env.local`.
- حدّث `docs/PROGRESS.md` بعد كل خطوة تخلص.

## طريقة البناء
- TDD: اكتب الاختبار، شغّله وشوفه يفشل، بعدها الكود. كل خطوة تخلص وهي خضراء على:
  `npm run lint && npm run typecheck && npm test && npm run test:e2e`
- Next.js 16 مختلف عن اللي تعرفه: اقرأ `node_modules/next/dist/docs/` قبل كتابة كود Next.
- الألوان والخط في `src/app/globals.css` (Amiri فقط، ألوان الرمل). شخصيات بدون ملامح، ولا تصوير لأنبياء أو صحابة.
- اختبارات المتصفح تستخدم قاعدة Neon من `.env.local`، بحسابات `e2e-*@e2e.kymk.example.com` تنحذف تلقائيًا بعد التشغيل.

## تشغيل الموقع محليًا
```powershell
cd C:\web-projects\kan-ya-ma-kan; npm run dev
```
- الموقع: http://localhost:3000
- صندوق البريد التجريبي (للتطوير فقط): http://localhost:3000/dev/mailbox
- ترقية مستخدم لأدمن: `npx tsx --env-file=.env.local scripts/make-admin.ts someone@example.com`
