import { eq } from 'drizzle-orm';
import type { Db } from '@/lib/db/client';
import { books } from '@/lib/db/schema';
import { saveChapters } from '@/lib/reading/chapters';

/**
 * Development only: gives one book plainly labelled sample text, so the reader can be
 * tried before phase 5 brings the real texts. The paragraphs are written for this
 * project (no source text is reproduced), and every chapter says it is a sample.
 */

const NOTICE = 'نص تجريبي للعرض فقط: النص الحقيقي لهذا الكتاب يُضاف من مصدر مفتوح في مرحلة الكتب.';

const PARAGRAPHS = [
  'في ليلة هادئة من ليالي الصيف، جلس الشيخ تحت نخلة قديمة في طرف القرية، وتحلّق حوله الصغار والكبار. كان صوته خفيضًا، لكن كل من في المجلس كان يسمعه، لأن الحكاية إذا بدأت سكت لها كل شيء حتى الريح.',
  'قال الشيخ إن الكتب بيوت، لكل بيت باب، ولكل باب مفتاح. ومفتاح الكتاب ليس ذهبًا ولا حديدًا، بل صبر القارئ على الصفحة الأولى حتى تفتح له الصفحة الثانية، ثم تأخذه الصفحات واحدة بعد أخرى إلى مكان لم يكن يعرفه.',
  'وكان في القرية فتى يحب الأسئلة أكثر مما يحب الأجوبة. يسأل عن النجم لماذا يلمع، وعن الماء لماذا يجري إلى الوادي ولا يصعد الجبل، وعن الناس لماذا يكتبون ما يعرفون ثم يموتون وتبقى كتابتهم بعدهم.',
  'فأخذه الشيخ يومًا إلى غرفة صغيرة فيها رفوف من خشب، وعلى الرفوف كتب مجلدة بالجلد، بعضها قديم تكاد أوراقه تتفتت، وبعضها جديد ما زالت رائحة الحبر فيه. وقال له: هذه أسئلة من سبقونا، وفيها شيء من أجوبتهم، فاقرأ وقارن واحكم بعقلك.',
  'جلس الفتى على الحصير، وفتح كتابًا لا يعرف اسمه، وبدأ يقرأ بصوت منخفض. كانت الكلمات أول الأمر ثقيلة كأنها حجارة، ثم صارت خفيفة كأنها طيور، ثم نسي أنه يقرأ، وصار يرى ما يقرأ كأنه أمامه.',
  'ومرّت الأيام، وصار الفتى يعود إلى الغرفة كل مساء، يأخذ كتابًا ويعيد آخر، ويكتب في دفتر صغير ما أعجبه وما لم يفهمه. وكان الشيخ يمر عليه أحيانًا فيقرأ في الدفتر ويبتسم، ولا يقول شيئًا، لأنه كان يعرف أن الطريق بدأ.',
];

function chapterText(offset: number, paragraphs: number): string {
  const out = [NOTICE];
  for (let i = 0; i < paragraphs; i++) out.push(PARAGRAPHS[(offset + i) % PARAGRAPHS.length]);
  return out.join('\n\n');
}

export async function addDemoText(db: Db, slug: string): Promise<number> {
  const [book] = await db.select({ id: books.id }).from(books).where(eq(books.slug, slug));
  if (!book) throw new Error(`no book with slug ${slug}`);
  const { pageCount } = await saveChapters(db, book.id, [
    { title: 'الفصل الأول: الحكاية تبدأ', text: chapterText(0, 18) },
    { title: 'الفصل الثاني: غرفة الكتب', text: chapterText(2, 18) },
    { title: 'الفصل الثالث: الدفتر الصغير', text: chapterText(4, 18) },
  ]);
  return pageCount;
}

// CLI (development only): npx tsx --env-file=.env.local scripts/demo-text.ts hayy-ibn-yaqzan
if (process.argv[1]?.replace(/\\/g, '/').endsWith('scripts/demo-text.ts')) {
  if (process.env.VERCEL_ENV === 'production') {
    console.error('demo-text: لا يُشغَّل على الموقع المنشور.');
    process.exit(1);
  }
  const slug = process.argv[2];
  if (!slug) {
    console.error('الاستخدام: npx tsx --env-file=.env.local scripts/demo-text.ts <slug>');
    process.exit(1);
  }
  void (async () => {
    const { db } = await import('@/lib/db/client');
    const pages = await addDemoText(db, slug);
    console.log(`نص تجريبي: ${slug} · عدد الصفحات: ${pages}`);
    process.exit(0);
  })().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
}
