import { describe, expect, test } from 'vitest';
import { blocksToText, checkChapters, htmlToBlocks, splitByHeadings, type Block } from '../../scripts/books/clean';

const wrap = (inner: string) => `<div class="mw-content-rtl mw-parser-output" lang="ar" dir="rtl">${inner}</div>`;
const words = (n: number, w = 'كلمة') => Array.from({ length: n }, () => w).join(' ');

describe('htmlToBlocks', () => {
  test('drops the header, contents box, edit links, styles, images and tables', () => {
    const html = wrap(`
      <style>.x{color:red}</style>
      <div class="wst-header ws-header ws-noexport noprint"><div id="headertemplate">كليلة ودمنة المؤلف ابن المقفع</div></div>
      <div id="toc" class="toc"><ul><li>1 باب</li></ul></div>
      <span typeof="mw:File"><img alt="بسم الله" src="x.png"></span>
      <table><tr><td>جدول</td></tr></table>
      <p>نص</p>`);
    expect(htmlToBlocks(html)).toEqual([{ kind: 'para', text: 'نص' }]);
  });

  test('removes footnotes and page markers', () => {
    const html = wrap(`<p>قال الشيخ<sup class="reference"><a href="#cite">[1]</a></sup> كلامًا [2] (ص 23) حسنًا</p>
      <div class="mw-references-wrap"><ol class="references"><li>المحقق: في نسخة أخرى</li></ol></div>`);
    expect(htmlToBlocks(html)).toEqual([{ kind: 'para', text: 'قال الشيخ كلامًا حسنًا' }]);
  });

  test("joins a verse's two halves", () => {
    const html = wrap('<div class="abyat-sdr">قِفَا نَبْكِ</div><div class="abyat-ajz">بِسِقْطِ اللِّوَى</div>');
    expect(htmlToBlocks(html)).toEqual([{ kind: 'verse', text: 'قِفَا نَبْكِ … بِسِقْطِ اللِّوَى' }]);
  });

  test('keeps diacritics, drops zero-width characters and collapses spaces', () => {
    const html = wrap('<p>&#8203;وَقَالَ   \n  دِمْنَةُ&#160;لِكَلِيلَةَ&#8203;</p>');
    expect(htmlToBlocks(html)).toEqual([{ kind: 'para', text: 'وَقَالَ دِمْنَةُ لِكَلِيلَةَ' }]);
  });

  test('turns <br> inside a paragraph into separate paragraphs', () => {
    expect(htmlToBlocks(wrap('<p>السطر الأول<br>السطر الثاني<br/></p>'))).toEqual([
      { kind: 'para', text: 'السطر الأول' },
      { kind: 'para', text: 'السطر الثاني' },
    ]);
  });

  test('drops scanning noise: words with Latin letters or stray symbols and no Arabic letter', () => {
    const html = wrap("<p>الشعر الذي كتبه على الصخرة -C-C -C-C'~u*~u^ûé S*~u^ûé*~u وقال سنة 1406</p>");
    expect(htmlToBlocks(html)).toEqual([{ kind: 'para', text: 'الشعر الذي كتبه على الصخرة وقال سنة 1406' }]);
  });

  test('drops «وصلات خارجية», «انظر أيضا», «مراجع» and «هوامش» sections up to the next heading of their level', () => {
    const html = wrap(`<h2>الجزء الأخير</h2><p>نص</p>
      <h2>وصلات خارجية</h2><p>بوابة الشعراء : ديوان الزير سالم</p><h3>روابط</h3><p>رابط</p>
      <h2>انظر أيضا</h2><p>كتاب آخر</p><h2>هوامش</h2><p>هامش</p><h2>خاتمة</h2><p>تم</p>`);
    expect(htmlToBlocks(html).map((b) => b.text)).toEqual(['الجزء الأخير', 'نص', 'خاتمة', 'تم']);
  });

  test('drops lines that are only a link to another wiki page (the book’s own navigation)', () => {
    const html = wrap(`<p><a href="/wiki/x" title="الزير سالم/الجزء الأول">الزير سالم/الجزء الأول</a><br>
      <a href="/wiki/y" title="الزير سالم/الجزء الثاني">الزير سالم/الجزء الثاني</a></p>
      <p>قال <a href="/wiki/z" title="مؤلف:الجاحظ">الجاحظ</a> كلامًا</p>`);
    expect(htmlToBlocks(html)).toEqual([{ kind: 'para', text: 'قال الجاحظ كلامًا' }]);
  });

  test('drops contents lists («فهرس», «فهرست», «طبعات», «الأجزاء») and leftover wiki «==» marks', () => {
    const html = wrap(`<h2>فهرس</h2><p>المقدمة</p><p>أهل خراسان</p><h2>المقدمة</h2><p>نص</p>
      <h3>واليوم الذي تاب فيه==</h3><p>تم</p><h2>طبعات</h2><p>طبعة بولاق</p>`);
    expect(htmlToBlocks(html).map((b) => b.text)).toEqual(['المقدمة', 'نص', 'واليوم الذي تاب فيه', 'تم']);
  });

  test('a poem laid out as a two-column table becomes verses; other tables still go', () => {
    const poem = `<table width="450px"><tbody>
      <tr><td>هل غادر الشعراء من متردم</td><td>أم هل عرفت الدار بعد توهم\n</td></tr>
      <tr><td>يا دار عبلة بالجواء تكلمي</td><td>و عمي صباحاً دار عبلة و اسلمي</td></tr>
      </tbody></table>`;
    const infobox = '<table><tr><th>المؤلف</th></tr><tr><td>عنترة</td><td>العصر الجاهلي</td><td>شاعر</td></tr></table>';
    expect(htmlToBlocks(wrap(poem + infobox))).toEqual([
      { kind: 'verse', text: 'هل غادر الشعراء من متردم … أم هل عرفت الدار بعد توهم' },
      { kind: 'verse', text: 'يا دار عبلة بالجواء تكلمي … و عمي صباحاً دار عبلة و اسلمي' },
    ]);
  });

  test('drops a footnote number glued to the end of a sentence, but keeps numbers in the text', () => {
    const html = wrap('<p>أقلهم حياء من الفرار.(1) وقال في الباب (2) من كتابه سنة (255)</p>');
    expect(htmlToBlocks(html)).toEqual([{ kind: 'para', text: 'أقلهم حياء من الفرار. وقال في الباب (2) من كتابه سنة (255)' }]);
  });

  test('drops the kashida (ـ) used to stretch words for print', () => {
    const html = wrap('<div class="abyat-sdr">عـفـتِ الـديـارُ</div><div class="abyat-ajz">بـمـنًـى</div>');
    expect(htmlToBlocks(html)).toEqual([{ kind: 'verse', text: 'عفتِ الديارُ … بمنًى' }]);
  });

  test('drops the navigation arrows left from the page footer', () => {
    expect(htmlToBlocks(wrap('<p>←وفي أيام عمر بن عبد العزيز →</p>'))).toEqual([{ kind: 'para', text: 'وفي أيام عمر بن عبد العزيز' }]);
  });

  test('headings carry their level and lose the edit link', () => {
    const html = wrap(`<div class="mw-heading mw-heading2"><h2 id="x">باب الأسد والثور</h2><span class="mw-editsection"><span class="mw-editsection-bracket">[</span><a>عدل</a><span class="mw-editsection-bracket">]</span></span></div>
      <h3>فصل</h3><p>نص</p>`);
    expect(htmlToBlocks(html)).toEqual([
      { kind: 'heading', level: 2, text: 'باب الأسد والثور' },
      { kind: 'heading', level: 3, text: 'فصل' },
      { kind: 'para', text: 'نص' },
    ]);
  });
});

describe('blocksToText', () => {
  test('paragraphs, verses and headings each become a paragraph', () => {
    const blocks: Block[] = [
      { kind: 'heading', level: 3, text: 'فصل' },
      { kind: 'para', text: 'نص' },
      { kind: 'verse', text: 'صدر … عجز' },
    ];
    expect(blocksToText(blocks)).toBe('فصل\n\nنص\n\nصدر … عجز');
  });
});

describe('splitByHeadings', () => {
  const para = (text: string): Block => ({ kind: 'para', text });
  const h = (level: 2 | 3, text: string): Block => ({ kind: 'heading', level, text });

  test('each heading of the level starts a chapter, and deeper headings stay in the text', () => {
    const chapters = splitByHeadings([h(2, 'الأول'), para('أ'), h(3, 'فرع'), para('ب'), h(2, 'الثاني'), para('ج')], 2, 'مقدمة');
    expect(chapters).toEqual([
      { title: 'الأول', text: 'أ\n\nفرع\n\nب' },
      { title: 'الثاني', text: 'ج' },
    ]);
  });

  test('a short intro joins the first chapter', () => {
    expect(splitByHeadings([para('تمهيد قصير'), h(2, 'الأول'), para('أ')], 2, 'مقدمة')).toEqual([
      { title: 'الأول', text: 'تمهيد قصير\n\nأ' },
    ]);
  });

  test('a long intro (30 words or more) becomes its own chapter named introTitle', () => {
    expect(splitByHeadings([para(words(30)), h(2, 'الأول'), para('أ')], 2, 'مقدمة')).toEqual([
      { title: 'مقدمة', text: words(30) },
      { title: 'الأول', text: 'أ' },
    ]);
  });

  test('chapters with no words are dropped, and no heading at all gives one chapter', () => {
    expect(splitByHeadings([h(2, 'فارغ'), h(2, 'الأول'), para('أ')], 2, 'مقدمة')).toEqual([{ title: 'الأول', text: 'أ' }]);
    expect(splitByHeadings([para('أ'), para('ب')], 2, 'الكتاب')).toEqual([{ title: 'الكتاب', text: 'أ\n\nب' }]);
  });
});

describe('checkChapters', () => {
  test('a clean chapter has no warnings', () => {
    expect(checkChapters([{ title: 'باب', text: words(40) }])).toEqual([]);
  });

  test('warns about a chapter under 30 words, leftover brackets and Latin letters above 2%', () => {
    expect(checkChapters([{ title: 'قصير', text: words(10) }])).toEqual(['«قصير»: أقل من 30 كلمة (10)']);
    expect(checkChapters([{ title: 'أقواس', text: `${words(40)} [3]` }])).toEqual(['«أقواس»: فيه أقواس مربعة']);
    // A Qur'an reference is part of the text, not a leftover.
    expect(checkChapters([{ title: 'آية', text: `${words(40)} [العنكبوت: 26] [الذاريات: 35- 36]` }])).toEqual([]);
    expect(checkChapters([{ title: 'لاتيني', text: `${words(40)} Wikisource edition notes` }])).toEqual([
      '«لاتيني»: فيه حروف لاتينية كثيرة',
    ]);
  });
});
