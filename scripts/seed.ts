import { sql } from 'drizzle-orm';
import type { Db } from '@/lib/db/client';
import { authors, books, bookSearch, sections } from '@/lib/db/schema';
import { searchTextFor } from '@/lib/library/search-text';

/**
 * Sample library for phase 2: the eight sections of spec §5, with two published
 * books each, metadata only. The real books come from scripts/books/import.ts, and a
 * re-run never touches a book that already has text.
 */

type SectionSeed = { slug: string; name: string; rule: string; description: string; coverColor: string };
export type AuthorSeed = { slug: string; name: string; deathYearHijri: number | null; deathYearGregorian: number | null; bio: string };
type BookSeed = { slug: string; title: string; author: string; section: string; description: string };

const SECTIONS: SectionSeed[] = [
  {
    slug: 'seerah',
    name: 'السيرة النبوية',
    rule: 'حياة النبي ﷺ وشمائله فقط',
    description: 'حياة النبي ﷺ من مولده إلى وفاته، وصفاته وأخلاقه، كما رواها أهل السير.',
    coverColor: '#96552E',
  },
  {
    slug: 'religious-culture',
    name: 'الثقافة الدينية والأخلاق',
    rule: 'الآداب والأخلاق والأذكار والرقائق. لا فقه تفصيلي ولا مسائل خلافية',
    description: 'كتب في حسن الخلق وأدب النفس والذكر، تُقرأ بهدوء وتبقى في القلب.',
    coverColor: '#5C4128',
  },
  {
    slug: 'islamic-history',
    name: 'التاريخ الإسلامي',
    rule: 'الخلافة والدول من بعد الهجرة: الأحداث والحكام',
    description: 'أخبار الخلفاء والدول والوقائع الكبرى، من الهجرة إلى القرون المتأخرة.',
    coverColor: '#7A3A2A',
  },
  {
    slug: 'arab-history',
    name: 'التاريخ العربي',
    rule: 'العرب قبل الإسلام، والقبائل والأنساب، وجزيرة العرب وأيامها',
    description: 'جزيرة العرب وقبائلها وأنسابها وأيامها، وما كان قبل الإسلام.',
    coverColor: '#4F5B32',
  },
  {
    slug: 'epics',
    name: 'الملاحم والسِّيَر الشعبية',
    rule: 'حكايات البطولة والخيال الشعبي',
    description: 'حكايات الأبطال والفرسان والليالي التي سهر عليها الناس جيلًا بعد جيل.',
    coverColor: '#2E6E73',
  },
  {
    slug: 'literature',
    name: 'الأدب والحكمة',
    rule: 'الشعر والنثر والأمثال والحكايات الرمزية',
    description: 'روائع النثر والشعر والأمثال، وحكايات رمزية تحمل الحكمة في ثوب القصة.',
    coverColor: '#8A6D3B',
  },
  {
    slug: 'travels',
    name: 'الرحلات والجغرافيا',
    rule: 'الرحلات ووصف البلدان',
    description: 'رحّالة جابوا الأرض ووصفوا ما رأوا من بلدان وأقوام وعجائب.',
    coverColor: '#5B3758',
  },
  {
    slug: 'science-thought',
    name: 'العلم والفكر في الحضارة الإسلامية',
    rule: 'العلوم والفلسفة والعمران',
    description: 'كتب صنعت أسئلة العلم والفلسفة والعمران في الحضارة الإسلامية.',
    coverColor: '#3B4A6B',
  },
];

export const AUTHORS: AuthorSeed[] = [
  { slug: 'ibn-hisham', name: 'ابن هشام', deathYearHijri: 213, deathYearGregorian: 828, bio: 'عبد الملك بن هشام، هذّب سيرة ابن إسحاق ورواها، فصارت أشهر كتب السيرة.' },
  { slug: 'al-tirmidhi', name: 'الترمذي', deathYearHijri: 279, deathYearGregorian: 892, bio: 'محمد بن عيسى الترمذي، محدّث من ترمذ، صاحب «الجامع» و«الشمائل».' },
  { slug: 'al-nawawi', name: 'النووي', deathYearHijri: 676, deathYearGregorian: 1277, bio: 'يحيى بن شرف النووي، عالم دمشقي اشتهرت كتبه بالوضوح والقرب من الناس.' },
  { slug: 'al-mawardi', name: 'الماوردي', deathYearHijri: 450, deathYearGregorian: 1058, bio: 'علي بن محمد الماوردي، قاضٍ وعالم من البصرة، كتب في الأدب والسياسة.' },
  { slug: 'al-tabari', name: 'الطبري', deathYearHijri: 310, deathYearGregorian: 923, bio: 'محمد بن جرير الطبري، مؤرخ ومفسّر من آمل في طبرستان، عاش في بغداد.' },
  { slug: 'ibn-al-athir', name: 'ابن الأثير', deathYearHijri: 630, deathYearGregorian: 1233, bio: 'عز الدين ابن الأثير، مؤرخ من الموصل، عُرف بحسن الترتيب ووضوح العبارة.' },
  { slug: 'al-hamdani', name: 'الهمداني', deathYearHijri: 334, deathYearGregorian: 945, bio: 'الحسن بن أحمد الهمداني، عالم يمني بالأنساب والجغرافيا، لُقّب «لسان اليمن».' },
  { slug: 'ibn-hazm', name: 'ابن حزم', deathYearHijri: 456, deathYearGregorian: 1064, bio: 'علي بن أحمد بن حزم، عالم أندلسي من قرطبة، كتب في الأنساب والأدب والفكر.' },
  { slug: 'folk-tradition', name: 'من التراث الشعبي', deathYearHijri: null, deathYearGregorian: null, bio: 'حكايات تناقلها الرواة جيلًا بعد جيل، ولا يُعرف لها مؤلف واحد.' },
  { slug: 'ibn-al-muqaffa', name: 'ابن المقفع', deathYearHijri: 142, deathYearGregorian: 759, bio: 'عبد الله بن المقفع، كاتب من أوائل أئمة النثر العربي، نقل «كليلة ودمنة».' },
  { slug: 'al-jahiz', name: 'الجاحظ', deathYearHijri: 255, deathYearGregorian: 869, bio: 'عمرو بن بحر الجاحظ، أديب البصرة، عُرف بالسخرية الذكية وسعة الاطلاع.' },
  { slug: 'ibn-battuta', name: 'ابن بطوطة', deathYearHijri: 779, deathYearGregorian: 1377, bio: 'محمد بن عبد الله بن بطوطة، رحّالة من طنجة، طاف المشرق والمغرب قرابة ثلاثين سنة.' },
  { slug: 'ibn-jubayr', name: 'ابن جبير', deathYearHijri: 614, deathYearGregorian: 1217, bio: 'محمد بن أحمد بن جبير، رحّالة وأديب أندلسي من بلنسية، دوّن رحلته إلى الحج.' },
  { slug: 'ibn-khaldun', name: 'ابن خلدون', deathYearHijri: 808, deathYearGregorian: 1406, bio: 'عبد الرحمن بن خلدون، مؤرخ ومفكّر من تونس، يُعدّ من مؤسسي علم الاجتماع.' },
  { slug: 'ibn-tufayl', name: 'ابن طفيل', deathYearHijri: 581, deathYearGregorian: 1185, bio: 'محمد بن عبد الملك بن طفيل، طبيب وفيلسوف أندلسي من وادي آش.' },
];

const BOOKS: BookSeed[] = [
  {
    slug: 'seerat-ibn-hisham',
    title: 'السيرة النبوية',
    author: 'ibn-hisham',
    section: 'seerah',
    description: 'أشهر كتب السيرة وأقدمها وصولًا إلينا. يروي حياة النبي ﷺ من نسبه ومولده إلى غزواته ووفاته، بأسلوب الرواية المتصلة.',
  },
  {
    slug: 'al-shamail-al-muhammadiyya',
    title: 'الشمائل المحمدية',
    author: 'al-tirmidhi',
    section: 'seerah',
    description: 'يصف النبي ﷺ في هيئته ولباسه وطعامه ونومه وكلامه وتواضعه. أحاديث قصيرة تقرّب صورته وأخلاقه للقارئ.',
  },
  {
    slug: 'riyad-al-salihin',
    title: 'رياض الصالحين',
    author: 'al-nawawi',
    section: 'religious-culture',
    description: 'مختارات من الأحاديث في الأخلاق والآداب والرقائق، مرتبة في أبواب قصيرة. من أكثر الكتب قراءةً في البيوت والمساجد.',
  },
  {
    slug: 'adab-al-dunya-wal-din',
    title: 'أدب الدنيا والدين',
    author: 'al-mawardi',
    section: 'religious-culture',
    description: 'كتاب في تهذيب النفس وحسن العشرة، يتكلم عن العقل والعلم والصداقة والكلام والصمت. يجمع الحكمة والشعر والخبر في عبارة سهلة.',
  },
  {
    slug: 'tarikh-al-tabari',
    title: 'تاريخ الرسل والملوك',
    author: 'al-tabari',
    section: 'islamic-history',
    description: 'المعروف بتاريخ الطبري، وهو من أوسع كتب التاريخ الإسلامي. يسوق أخبار الخلافة والدول سنة بعد سنة، بأسانيدها ورواياتها.',
  },
  {
    slug: 'al-kamil-fil-tarikh',
    title: 'الكامل في التاريخ',
    author: 'ibn-al-athir',
    section: 'islamic-history',
    description: 'تاريخ شامل مرتب على السنين، يمتد إلى زمن المؤلف في القرن السابع الهجري. يتميز بربط الأحداث وتلخيصها بوضوح.',
  },
  {
    slug: 'sifat-jazirat-al-arab',
    title: 'صفة جزيرة العرب',
    author: 'al-hamdani',
    section: 'arab-history',
    description: 'وصف لجزيرة العرب: جبالها وأوديتها ومياهها ومدنها وقبائلها. من أقدم ما كُتب عن جغرافيا الجزيرة بعين عالم من أهلها.',
  },
  {
    slug: 'jamharat-ansab-al-arab',
    title: 'جمهرة أنساب العرب',
    author: 'ibn-hazm',
    section: 'arab-history',
    description: 'مرجع جامع في أنساب القبائل العربية وفروعها وأشهر رجالها. يرتب العرب عدنانيين وقحطانيين في أسلوب موجز.',
  },
  {
    slug: 'alf-layla-wa-layla',
    title: 'ألف ليلة وليلة',
    author: 'folk-tradition',
    section: 'epics',
    description: 'حكايات شهرزاد التي تقصّها على الملك شهريار ليلة بعد ليلة. عالم من التجار والبحّارة والجن والمدن العجيبة.',
  },
  {
    slug: 'sirat-antara',
    title: 'سيرة عنترة بن شداد',
    author: 'folk-tradition',
    section: 'epics',
    description: 'سيرة الفارس الشاعر عنترة العبسي، من عبوديته إلى فروسيته وحبه لعبلة. ملحمة شعبية رواها الحكواتية في المقاهي قرونًا.',
  },
  {
    slug: 'kalila-wa-dimna',
    title: 'كليلة ودمنة',
    author: 'ibn-al-muqaffa',
    section: 'literature',
    description: 'حكايات على ألسنة الحيوان تحمل الحكمة في السياسة والصداقة والمكر. نقلها ابن المقفع إلى العربية فصارت من عيون النثر.',
  },
  {
    slug: 'al-bukhala',
    title: 'البخلاء',
    author: 'al-jahiz',
    section: 'literature',
    description: 'نوادر وأخبار عن البخلاء وحججهم الطريفة في الدفاع عن بخلهم. كتاب ساخر يرسم صورًا حية من مجتمع البصرة وبغداد.',
  },
  {
    slug: 'rihlat-ibn-battuta',
    title: 'تحفة النظار في غرائب الأمصار وعجائب الأسفار',
    author: 'ibn-battuta',
    section: 'travels',
    description: 'المعروف برحلة ابن بطوطة. يحكي فيها رحلته من طنجة إلى مكة والهند والصين وبلاد السودان، وما رأى من عادات الناس.',
  },
  {
    slug: 'rihlat-ibn-jubayr',
    title: 'رحلة ابن جبير',
    author: 'ibn-jubayr',
    section: 'travels',
    description: 'يوميات رحلة من الأندلس إلى الحج، مرورًا بمصر والحجاز والعراق والشام وصقلية. وصف دقيق للمدن والطرق والمساجد.',
  },
  {
    slug: 'muqaddimat-ibn-khaldun',
    title: 'مقدمة ابن خلدون',
    author: 'ibn-khaldun',
    section: 'science-thought',
    description: 'مقدمة كتابه في التاريخ، وفيها نظريته في العمران وقيام الدول وسقوطها. من أهم الكتب في فهم المجتمع والتاريخ.',
  },
  {
    slug: 'hayy-ibn-yaqzan',
    title: 'حي بن يقظان',
    author: 'ibn-tufayl',
    section: 'science-thought',
    description: 'قصة فلسفية عن طفل ينشأ وحيدًا في جزيرة، فيتأمل الطبيعة حتى يصل إلى المعرفة بعقله. من أشهر القصص الفلسفية في التراث.',
  },
];

/** Fixed dates, so «الأحدث» order is the same on every run. */
const PUBLISHED_BASE = Date.UTC(2026, 11, 1);

function excluded(column: string) {
  return sql.raw(`excluded.${column}`);
}

/** Idempotent: upserts by slug and rewrites every `book_search` row. */
export async function seed(
  db: Db,
  { sampleBooks = true }: { sampleBooks?: boolean } = {},
): Promise<{ sections: number; authors: number; books: number }> {
  return db.transaction(async (tx) => {
    const sectionRows = await tx
      .insert(sections)
      .values(SECTIONS.map((s, i) => ({ ...s, sortOrder: i + 1 })))
      .onConflictDoUpdate({
        target: sections.slug,
        set: {
          name: excluded('name'),
          rule: excluded('rule'),
          description: excluded('description'),
          coverColor: excluded('cover_color'),
          sortOrder: excluded('sort_order'),
        },
      })
      .returning({ id: sections.id, slug: sections.slug, name: sections.name });

    const authorRows = await tx
      .insert(authors)
      .values(AUTHORS)
      .onConflictDoUpdate({
        target: authors.slug,
        set: {
          name: excluded('name'),
          deathYearHijri: excluded('death_year_hijri'),
          deathYearGregorian: excluded('death_year_gregorian'),
          bio: excluded('bio'),
        },
      })
      .returning({ id: authors.id, slug: authors.slug, name: authors.name });

    const sectionBySlug = new Map(sectionRows.map((r) => [r.slug, r]));
    const authorBySlug = new Map(authorRows.map((r) => [r.slug, r]));
    const lookup = <T>(map: Map<string, T>, slug: string): T => {
      const row = map.get(slug);
      if (!row) throw new Error(`seed: unknown slug ${slug}`);
      return row;
    };

    if (!sampleBooks) return { sections: sectionRows.length, authors: authorRows.length, books: 0 };

    const bookRows = await tx
      .insert(books)
      .values(
        BOOKS.map((b, i) => ({
          slug: b.slug,
          title: b.title,
          description: b.description,
          authorId: lookup(authorBySlug, b.author).id,
          sectionId: lookup(sectionBySlug, b.section).id,
          pageCount: 0,
          sourceName: 'قريبًا',
          status: 'published' as const,
          publishedAt: new Date(PUBLISHED_BASE + i * 60_000),
        })),
      )
      .onConflictDoUpdate({
        target: books.slug,
        set: {
          title: excluded('title'),
          description: excluded('description'),
          authorId: excluded('author_id'),
          sectionId: excluded('section_id'),
          pageCount: excluded('page_count'),
          sourceName: excluded('source_name'),
          status: excluded('status'),
          publishedAt: excluded('published_at'),
        },
        // A book with real text (phase 5) belongs to the catalog import, not to the samples.
        where: sql`${books.pageCount} = 0`,
      })
      .returning({ id: books.id, slug: books.slug });

    const bookIdBySlug = new Map(bookRows.map((r) => [r.slug, r.id]));
    const written = BOOKS.filter((b) => bookIdBySlug.has(b.slug));
    if (!written.length) return { sections: sectionRows.length, authors: authorRows.length, books: 0 };
    await tx
      .insert(bookSearch)
      .values(
        written.map((b) => ({
          bookId: lookup(bookIdBySlug, b.slug),
          normalizedText: searchTextFor({
            title: b.title,
            author: lookup(authorBySlug, b.author).name,
            description: b.description,
            section: lookup(sectionBySlug, b.section).name,
          }),
        })),
      )
      .onConflictDoUpdate({ target: bookSearch.bookId, set: { normalizedText: excluded('normalized_text') } });

    return { sections: sectionRows.length, authors: authorRows.length, books: bookRows.length };
  });
}

// CLI: npx tsx --env-file=.env.local scripts/seed.ts [--no-sample-books]
// --no-sample-books: sections and authors only (the launch database gets its books from scripts/books/import.ts).
// No top-level await: tsx runs this file as CommonJS (package.json has no "type": "module").
if (process.argv[1]?.replace(/\\/g, '/').endsWith('scripts/seed.ts')) {
  void (async () => {
    const { db } = await import('@/lib/db/client');
    const counts = await seed(db, { sampleBooks: !process.argv.includes('--no-sample-books') });
    console.log(`أقسام: ${counts.sections} · مؤلفون: ${counts.authors} · كتب: ${counts.books}`);
    process.exit(0);
  })().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
}
