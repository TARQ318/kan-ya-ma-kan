import { AUTHORS, type AuthorSeed } from '../seed';

/**
 * The real library: every book and volume the import brings in from Arabic Wikisource.
 * A book is published only when the owner has approved it here (`approved: true`).
 *
 * Sources (spec §5): ar.wikisource.org only. Hindawi is excluded (its terms forbid
 * redistributing any content) and so are Shamela copies.
 */

export type SectionSlug =
  | 'seerah'
  | 'religious-culture'
  | 'islamic-history'
  | 'arab-history'
  | 'epics'
  | 'literature'
  | 'travels'
  | 'science-thought';

export type Source = (
  /** One page; chapters start at headings of `split` or above (no `split`: the page is one chapter). */
  | {
      kind: 'page';
      title: string;
      split?: 2 | 3;
      /** Section titles the page writes as plain paragraphs: a chapter starts at each (each must be there). */
      headings?: string[];
    }
  /** An index page: each page of the book it links to is a chapter (or several, with `split`). */
  | { kind: 'index'; title: string; split?: 2 | 3 }
  /** A book laid out unevenly: these pages in this order, each a chapter (or several, with `split`). */
  | { kind: 'parts'; title: string; parts: { page: string; title?: string; split?: 2 | 3 }[] }
  /** Our own volume (مجلد): complete pieces, kept as written, each a chapter that ends with its source. */
  | { kind: 'volume'; pieces: { title: string; page: string; heading?: string; work: string }[] }
) & {
  /** Chapter titles to correct (a typo in the source, or a page named «الصفحة الأولى»). */
  rename?: Record<string, string>;
  /**
   * Where a later commentary starts inside each chapter: the paragraph that begins with this
   * marker and everything after it are left out (a modern commentary has rights; spec §3).
   */
  cutAt?: string;
  /**
   * Corrections to the source text, each checked against a verified reference (a Qur'an
   * quotation against Tanzil, see docs/books/quran-check.md). Each `find` must occur exactly once.
   */
  fixes?: { find: string; replace: string; why: string }[];
  /**
   * The source's ayah references are unreliable (added by a later editor, many missing their
   * last digit): rewrite each to the ayahs the quote is in, from the verified Tanzil text.
   */
  repairQuranRefs?: true;
};

export type CatalogBook = {
  slug: string;
  title: string;
  section: SectionSlug;
  description: string;
  approved: boolean;
  author: AuthorSeed;
  source: Source;
};

/** An author the sample library already has, so the import never rewrites them differently. */
function known(slug: string): AuthorSeed {
  const author = AUTHORS.find((a) => a.slug === slug);
  if (!author) throw new Error(`catalog: unknown author ${slug}`);
  return author;
}

const author = (slug: string, name: string, deathYearHijri: number | null, deathYearGregorian: number | null, bio: string): AuthorSeed => ({
  slug,
  name,
  deathYearHijri,
  deathYearGregorian,
  bio,
});

const IBN_ABD_AL_WAHHAB = author('ibn-abd-al-wahhab', 'محمد بن عبد الوهاب', 1206, 1792, 'محمد بن عبد الوهاب التميمي، عالم من العيينة في نجد، كتب في العقيدة والسيرة والفقه.');
const IBN_AL_JAWZI = author('ibn-al-jawzi', 'ابن الجوزي', 597, 1201, 'عبد الرحمن بن علي بن الجوزي، واعظ ومؤرخ من بغداد، اشتهر بكثرة تصانيفه وبلاغة مواعظه.');
const AL_SUYUTI = author('al-suyuti', 'السيوطي', 911, 1505, 'جلال الدين عبد الرحمن السيوطي، عالم مصري موسوعي ترك مئات الكتب في التفسير والحديث واللغة والتاريخ.');
const AL_WAQIDI = author('al-waqidi', 'الواقدي', 207, 823, 'محمد بن عمر الواقدي، مؤرخ من المدينة عاش في بغداد، اشتهر بكتب المغازي والفتوح.');
const IBN_ABD_RABBIH = author('ibn-abd-rabbih', 'ابن عبد ربه', 328, 940, 'أحمد بن محمد بن عبد ربه، أديب وشاعر من قرطبة، صاحب «العقد الفريد».');
const AL_HARIRI = author('al-hariri', 'الحريري', 516, 1122, 'القاسم بن علي الحريري، أديب من البصرة، اشتهرت مقاماته بالبلاغة والسجع واللعب بالألفاظ.');
const JAHILI_POETS = author('jahili-poets', 'شعراء المعلقات', null, null, 'شعراء من العصر الجاهلي، تقول الرواية إن قصائدهم عُلّقت لجودتها، وحفظها الرواة جيلًا بعد جيل.');
const IBN_FADLAN = author('ibn-fadlan', 'ابن فضلان', null, null, 'أحمد بن فضلان، كاتب في سفارة الخليفة المقتدر إلى ملك الصقالبة سنة 309هـ، ودوّن ما رآه فيها.');
const AL_MUQADDASI = author('al-muqaddasi', 'المقدسي', 380, 990, 'محمد بن أحمد المقدسي البشاري، جغرافي من بيت المقدس طاف أقاليم الإسلام ووصفها بعين شاهد.');
const AL_GHAZALI = author('al-ghazali', 'الغزالي', 505, 1111, 'أبو حامد محمد الغزالي، عالم ومفكر من طوس، درّس في نظامية بغداد ثم اعتزل للتأمل والكتابة.');
const IBN_AL_NADIM = author('ibn-al-nadim', 'ابن النديم', 385, 995, 'محمد بن إسحاق بن النديم، ورّاق من بغداد، جمع أخبار الكتب ومؤلفيها في «الفهرست».');

/** The ten poems of «المعلقات العشر», each a page of its own on Wikisource. */
const MUALLAQAT = [
  'امرئ القيس',
  'طرفة بن العبد',
  'زهير بن أبي سلمى',
  'لبيد بن ربيعة',
  'عمرو بن كلثوم',
  'عنترة بن شداد',
  'الحارث بن حلزة اليشكري',
  'الأعشى',
  'النابغة الذبياني',
  'عبيد الأبرص',
].map((poet) => ({ title: `معلقة ${poet}`, page: `معلقة ${poet}`, work: `«معلقة ${poet}»` }));


export const CATALOG: CatalogBook[] = [
  // السيرة النبوية
  {
    slug: 'mukhtasar-seerat-al-rasul',
    title: 'مختصر سيرة الرسول ﷺ',
    section: 'seerah',
    description: 'مختصر في السيرة النبوية، يبدأ بأخبار الأنبياء والعرب قبل البعثة، ثم يروي حياة النبي ﷺ ومغازيه في فصول قصيرة.',
    approved: false,
    author: IBN_ABD_AL_WAHHAB,
    source: {
      kind: 'page',
      title: 'مختصر سيرة الرسول صلى الله عليه وسلم',
      split: 2,
      fixes: [{ find: '{ خير من أولئك }', replace: '{ خير من أولئكم }', why: 'القمر 43: «أولئكم» نقصت ميمها في النقل' }],
    },
  },
  {
    slug: 'min-seerat-ibn-hisham',
    title: 'من سيرة ابن هشام',
    section: 'seerah',
    description: 'فصول من أشهر كتب السيرة: نسب النبي ﷺ ومولده ونشأته وبدء الوحي والدعوة. هذا ما توفّر نصه في ويكي مصدر من المجلد الأول.',
    approved: false,
    author: known('ibn-hisham'),
    source: { kind: 'index', title: 'سيرة ابن هشام/المجلد الأول' },
  },
  // الثقافة الدينية والأخلاق
  {
    slug: 'al-arbaun-al-nawawiyya',
    title: 'الأربعون النووية',
    section: 'religious-culture',
    description: 'اثنان وأربعون حديثًا جمعها النووي، كل حديث منها أصل من أصول الدين والأخلاق. نص الأحاديث كما جمعها، يحفظها الصغار والكبار.',
    approved: false,
    author: known('al-nawawi'),
    // The Wikisource page adds an unsigned commentary after each hadith; only al-Nawawi's text is kept.
    // Checked hadith by hadith against sunnah.com/nawawi40 (docs/books/hadith-check.md).
    source: {
      kind: 'page',
      title: 'الأربعون النووية',
      split: 3,
      cutAt: 'شرح وفوائد الحديث',
      fixes: [
        { find: 'تركه مالا يعنيه', replace: 'تركه ما لا يعنيه', why: '12: «مالا» تُقرأ «مالًا»' },
        { find: '"لا تغضب". (رواه البخاري ومسلم)', replace: '"لا تغضب". (رواه البخاري)', why: '16: الحديث في البخاري وحده' },
        { find: 'شيئاً أدخل الجنة؟', replace: 'شيئاً، أأدخل الجنة؟', why: '22: سؤال «أأدخل الجنة؟»' },
        { find: 'أو تملأ بين السماء', replace: 'أو تملأ ما بين السماء', why: '23: سقطت «ما»' },
        { find: 'النواس بن سمعان رضي الله عنهما', replace: 'النواس بن سمعان رضي الله عنه', why: '27: صحابي واحد' },
        { find: 'فإن كل بدعة ضلالة، وكل ضلالة في النار"', replace: 'فإن كل بدعة ضلالة"', why: '28: «وكل ضلالة في النار» ليست في رواية أبي داود والترمذي' },
        { find: 'فلاتضيعوها', replace: 'فلا تضيعوها', why: '30: كلمتان ملتصقتان' },
        { find: 'إلى سبعمائة ضعف،', replace: 'إلى سبعمائة ضعف إلى أضعاف كثيرة،', why: '37: سقطت «إلى أضعاف كثيرة»' },
      ],
    },
  },
  {
    slug: 'sayd-al-khatir',
    title: 'صيد الخاطر',
    section: 'religious-culture',
    description: 'خواطر وتأملات دوّنها ابن الجوزي في فصول قصيرة، في النفس والوقت والعلم والزهد. كل فصل يُقرأ في دقائق.',
    approved: false,
    author: IBN_AL_JAWZI,
    source: { kind: 'index', title: 'صيد الخاطر' },
  },
  // التاريخ الإسلامي
  {
    slug: 'tarikh-al-khulafa',
    title: 'تاريخ الخلفاء',
    section: 'islamic-history',
    description: 'سير الخلفاء من أبي بكر الصديق إلى خلفاء بني العباس في زمن المؤلف، خليفةً خليفة، بأسلوب موجز.',
    approved: false,
    author: AL_SUYUTI,
    source: {
      kind: 'page',
      title: 'تاريخ الخلفاء',
      split: 2,
      fixes: [{ find: 'تاريخ الخلفاء\n\n[[::تصنيف:تاريخ الخلفاء:مطبوع| ]] … نزل نسخة مطبوعة\n\n', replace: '', why: 'العنوان وتصنيف الويكي ورابط التنزيل' }],
    },
  },
  {
    slug: 'al-kamil-fil-tarikh',
    title: 'الكامل في التاريخ: المجلد الأول',
    section: 'islamic-history',
    description: 'تاريخ شامل مرتب على السنين. هذا المجلد الأول، من بدء الخلق وأخبار الأنبياء والأمم إلى أحوال العرب قبل الإسلام.',
    approved: false,
    author: known('ibn-al-athir'),
    source: { kind: 'index', title: 'الكامل في التاريخ', split: 2 },
  },
  {
    slug: 'futuh-al-sham',
    title: 'فتوح الشام',
    section: 'islamic-history',
    description: 'أخبار فتح الشام في عهد أبي بكر وعمر: وصايا الخليفة للقادة، ومسير خالد بن الوليد، ومعارك دمشق وما بعدها، برواية قصصية. يُنسب إلى الواقدي.',
    approved: false,
    author: AL_WAQIDI,
    // The wiki editor's ayah references mostly lost their last digit; they are rebuilt from Tanzil.
    source: {
      kind: 'index',
      title: 'فتوح الشام',
      split: 2,
      repairQuranRefs: true,
      fixes: [
        { find: 'مِنْكُمْ منكم}', replace: 'مِنْكُمْ}', why: 'النساء 59: «منكم» مكررة في النقل' },
        { find: 'الْمُفْلِحُونَ} [المائدة: 5]', replace: 'الْمُفْلِحُونَ} [المجادلة: 22]', why: 'الآية في المجادلة 22، والمرجع غلط' },
        {
          find: 'لَشَدِيدٌ، وَمَا هِيَ مِنَ',
          replace: 'لَشَدِيدٌ} [إبراهيم: 7]، {وَمَا هِيَ مِنَ',
          why: 'آيتان في قوس واحد: «إن عذابي لشديد» إبراهيم 7، و«وما هي من الظالمين ببعيد» هود 83',
        },
      ],
    },
  },
  // التاريخ العربي
  {
    slug: 'sifat-jazirat-al-arab',
    title: 'صفة جزيرة العرب: الجزء الأول',
    section: 'arab-history',
    description: 'وصف لجزيرة العرب: جبالها وأوديتها ومياهها ومدنها وقبائلها. من أقدم ما كُتب عن جغرافيا الجزيرة بعين عالم من أهلها.',
    approved: false,
    author: known('al-hamdani'),
    // One long page whose section titles are plain paragraphs.
    source: {
      kind: 'page',
      title: 'صفة جزيرة العرب/الجزء الأول',
      headings: [
        'معرفة أفضل البلاد المعمورة',
        'معرفة وضع هذه الجزيرة في المعمور',
        'معرفة قسمة الأقاليم لهرمس الحكيم',
        'معرفة قسمة الأقاليم لبطليموس',
        'معرفة ما بعد الإقليم السابع',
        'ما أتى عن بطليموس من تفصيل أجزاء شق الشمال',
        'اختلاف الناس في العرض والطول',
        'ما أتى عن بطليموس القلوذي في طبائع أهل العمران من الأرض',
        'معرفة أطوال مدن العرب المشهورة وعروضها',
        'صفة معمور الأرض',
        'باب ما جاء عن ابن عباس',
        'معرفة تفصيل هذه الجزيرة',
        'صفة اليمن الخضراء',
        'ذكر جزائر البحر',
        'مدن اليمن التهامية',
        'مدن اليمن النجدية',
        'ما وقع باليمن من جبل السراة',
        'أودية السراة',
        'مآثر هذه المواضع',
      ],
    },
  },
  {
    slug: 'ayyam-al-arab',
    title: 'أيام العرب ووقائعهم',
    section: 'arab-history',
    description: 'أخبار حروب العرب ووقائعهم في الجاهلية وما قيل فيها من الشعر، من كتاب «الدرة الثانية» في «العقد الفريد».',
    approved: false,
    author: IBN_ABD_RABBIH,
    source: {
      kind: 'parts',
      title: 'العقد الفريد',
      parts: ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس'].map((n, i) => ({
        page: `العقد الفريد/الجزء الرابع/${15 + i}`,
        title: `أيام العرب: القسم ${n}`,
      })),
    },
  },
  // الملاحم والسير الشعبية
  {
    slug: 'al-zir-salem',
    title: 'الزير سالم',
    section: 'epics',
    description: 'سيرة شعبية عن المهلهل بن ربيعة، الملقب بالزير سالم، وثأره لأخيه كليب في حرب البسوس بين بكر وتغلب. رواها الحكواتية جيلًا بعد جيل.',
    approved: false,
    author: known('folk-tradition'),
    source: {
      kind: 'parts',
      title: 'الزير سالم',
      parts: [
        { page: 'الزير سالم/الجزء الأول' },
        { page: 'الزير سالم/الجزء الثاني' },
        { page: 'الزير سالم/الجزء الثالث' },
        { page: 'الزير سالم/الجزء الثالث/في حرب البسوس بين بكر وتغلب' },
        { page: 'الزير سالم', split: 2 },
      ],
      rename: { 'الجزاء الرابع': 'الجزء الرابع' },
    },
  },
  {
    // From «ألف ليلة وليلة», only this tale: the frame story and several other tales are not for a family site.
    slug: 'hikayat-al-sindbad',
    title: 'حكاية السندباد البحري',
    section: 'epics',
    description: 'رحلات السندباد البحري السبع كما ترويها «ألف ليلة وليلة»: جزر عجيبة وطيور عملاقة وتجارة ومغامرات في البحار، يرويها السندباد ليلة بعد ليلة.',
    approved: false,
    author: known('folk-tradition'),
    // The night numbers repeat (531–553, then 531–560) as on Wikisource; the story runs in order.
    source: {
      kind: 'page',
      title: 'ألف ليلة وليلة/السندباد البحري',
      split: 2,
      fixes: [{ find: '<ألف ليلة وليلة\n\n', replace: '', why: 'رابط الرجوع لصفحة الكتاب في الويكي' }],
    },
  },
  // الأدب والحكمة
  {
    slug: 'kalila-wa-dimna',
    title: 'كليلة ودمنة',
    section: 'literature',
    description: 'حكايات على ألسنة الحيوان تحمل الحكمة في السياسة والصداقة والمكر. نقلها ابن المقفع إلى العربية فصارت من عيون النثر.',
    approved: false,
    author: known('ibn-al-muqaffa'),
    source: { kind: 'index', title: 'كليلة ودمنة' },
  },
  {
    slug: 'al-bukhala',
    title: 'البخلاء',
    section: 'literature',
    description: 'نوادر وأخبار عن البخلاء وحججهم الطريفة في الدفاع عن بخلهم. كتاب ساخر يرسم صورًا حية من مجتمع البصرة وبغداد.',
    approved: false,
    author: known('al-jahiz'),
    // After «قصة أهل البصرة من المسجديين» the page has no headings: the stories start inside
    // paragraphs («قصة الكندي: حدثني…»), so a chapter starts at each of these titles.
    source: {
      kind: 'page',
      title: 'البخلاء',
      split: 2,
      headings: [
        'قصة زبيدة بن حميد',
        'قصة ليلى الناعطية',
        'قصة أحمد بن خلف',
        'حديث خالد بن يزيد',
        'قصة الحزامي',
        'قصة الكندي',
        'قصة محمد بن أبي المؤمل',
        'قصة أسد بن جاني',
        'قصة تمام بن جعفر',
        'قصة ابن العقدى',
        'رسالة أبي العاص بن عبد الوهاب بن عبد المجيد الثقفي إلى الثقفي',
      ],
      fixes: [{ find: 'النظّام «4» قال', replace: 'النظّام قال', why: 'رقم حاشية' }],
    },
  },
  {
    slug: 'al-muallaqat-al-ashr',
    title: 'المعلقات العشر',
    section: 'literature',
    description: 'مجلد يجمع أشهر قصائد الشعر الجاهلي: معلقات امرئ القيس وطرفة وزهير ولبيد وعمرو بن كلثوم وعنترة والحارث بن حلزة، ومعها قصائد الأعشى والنابغة وعبيد بن الأبرص.',
    approved: false,
    author: JAHILI_POETS,
    source: { kind: 'volume', pieces: MUALLAQAT },
  },
  {
    slug: 'maqamat-al-hariri',
    title: 'مقامات الحريري',
    section: 'literature',
    description: 'مقامات يرويها الحارث بن همام عن أبي زيد السروجي، الأديب المحتال الفصيح. من روائع النثر المسجوع في العربية.',
    approved: false,
    author: AL_HARIRI,
    source: { kind: 'index', title: 'مقامات الحريري' },
  },
  {
    slug: 'tawq-al-hamama',
    title: 'طوق الحمامة',
    section: 'literature',
    description: 'رسالة ابن حزم في المحبة: معانيها وعلاماتها وأحوالها، بأخبار من الأندلس وأشعار، وتختم بفضل العفاف.',
    approved: false,
    author: known('ibn-hazm'),
    source: { kind: 'index', title: 'طوق الحمامة' },
  },
  // الرحلات والجغرافيا
  {
    slug: 'rihlat-ibn-jubayr',
    title: 'رحلة ابن جبير',
    section: 'travels',
    description:
      'يوميات رحلة من غرناطة إلى الحج: البحر وأهواله، والإسكندرية والقاهرة، والنيل والصحراء إلى عيذاب، ثم جدة ومكة والمدينة، فالعراق. وصف دقيق للمدن والطرق والناس.',
    approved: false,
    author: known('ibn-jubayr'),
    // The Wikisource index links only 23 of the book's pages; the rest are listed here in the
    // order of the journey (checked by their dates). «الصفحة الأولى/الثانية» repeat the first two.
    source: {
      kind: 'parts',
      title: 'رحلة ابن جبير',
      parts: [
        'في الاندلس',
        'أهوال البحر',
        'البشرى بالسلامة',
        'شهر ذي الحجة من السنة المذكورة',
        'ذكر بعض أخبار الإسكندرية وآثاره',
        'منار الإسكندرية',
        'مناقب الإسكندرية',
        'ذكر مصر والقاهرة',
        'ذكر مشاهد أهل البيت رضي الله عنهم',
        'مشاهد الشريفات رضي الله عنهن',
        'ذكر مشاهد بعض أصحاب النبي',
        'مشاهد الأئمة العلماء الزهاد',
        'قلعة القاهرة',
        'مارستان المجانين',
        'مسجد ابن طولون',
        'مآثر السلطان ومفاخره',
        'معجزة البناء',
        'روضة النيل',
        'عدل صلاح الدين',
        'شهر محرم سنة تسع وسبعين',
        'ذكر ما استدرك خبره',
        'رجع الذكر',
        'ما اجتزنا من المواضع',
        'مواقف خزي ومهانة',
        'أحفل مراسي الدنيا',
        'البحر الأحمر',
        'جدة',
        'الموحدون',
        'مكة المكرمة',
        'العمرة الرجبية',
        'شهر رمضان المعظم',
        'شهر شوال',
        'شهر ذي القعدة',
        'شهر ذي الحجة',
        'الرحلة إلى المدينة',
        'الرحلة إلى العراق',
      ].map((name) => ({ page: `رحلة ابن جبير/${name}` })),
      rename: { 'في الاندلس': 'في الأندلس' },
    },
  },
  {
    slug: 'risalat-ibn-fadlan',
    title: 'رسالة ابن فضلان',
    section: 'travels',
    description: 'وصف سفارة من بغداد إلى بلاد الصقالبة على نهر الفولغا سنة 309هـ، وما رآه ابن فضلان من أحوال الترك والصقالبة والروس.',
    approved: false,
    author: IBN_FADLAN,
    source: { kind: 'page', title: 'رحلة ابن فضلان', split: 2 },
  },
  {
    slug: 'ahsan-al-taqasim',
    title: 'أحسن التقاسيم في معرفة الأقاليم',
    section: 'travels',
    description: 'جغرافيا العالم الإسلامي كما رآها رحّالة طاف أقاليمه: البلدان والطرق والأسواق وعادات الناس.',
    approved: false,
    author: AL_MUQADDASI,
    source: { kind: 'index', title: 'أحسن التقاسيم في معرفة الأقاليم' },
  },
  // العلم والفكر في الحضارة الإسلامية
  {
    slug: 'hayy-ibn-yaqzan',
    title: 'حي بن يقظان',
    section: 'science-thought',
    description: 'قصة فلسفية عن طفل ينشأ وحيدًا في جزيرة، فيتأمل الطبيعة حتى يصل إلى المعرفة بعقله. من أشهر القصص الفلسفية في التراث.',
    approved: false,
    author: known('ibn-tufayl'),
    source: { kind: 'page', title: 'حي بن يقظان' },
  },
  // «عيون الأنباء في طبقات الأطباء» was left out (2026-12-02): Wikisource has only 8 of its
  // 15 chapters, their indexes are mostly empty, and the import gave 4 pages.
  {
    slug: 'al-munqidh-min-al-dalal',
    title: 'المنقذ من الضلال',
    section: 'science-thought',
    description: 'سيرة الغزالي الفكرية بقلمه: شكّه ثم بحثه في علم الكلام والفلسفة والتصوف، حتى وصل إلى اليقين.',
    approved: false,
    author: AL_GHAZALI,
    source: { kind: 'page', title: 'المنقذ من الضلال', split: 2 },
  },
  {
    slug: 'al-fihrist',
    title: 'الفهرست',
    section: 'science-thought',
    description: 'فهرس لكتب العرب وغيرهم حتى القرن الرابع الهجري وأخبار مؤلفيها، في عشر مقالات. صورة نادرة لحركة العلم والتأليف في بغداد.',
    approved: false,
    author: IBN_AL_NADIM,
    source: { kind: 'index', title: 'الفهرست', split: 2, rename: { 'كتب هرمس في الصنعة:': 'كتب هرمس في الصنعة' } },
  },
];
