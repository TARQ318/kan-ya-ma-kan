import { describe, expect, test } from 'vitest';
import { paginate } from '@/lib/reading/paginate';

/** `n` distinct Arabic words, numbered so order can be checked. */
const words = (n: number, from = 0) => Array.from({ length: n }, (_, i) => `كلمة${from + i}`);
const paragraphs = (count: number, size: number) =>
  Array.from({ length: count }, (_, p) => words(size, p * size).join(' ')).join('\n\n');
const wordsOf = (pages: string[]) => pages.join(' ').split(/\s+/).filter(Boolean);
const count = (page: string) => page.split(/\s+/).filter(Boolean).length;

describe('paginate', () => {
  test('packs paragraphs into pages of about 250 words, keeping every word in order', () => {
    const pages = paginate(paragraphs(12, 50)); // 600 words
    expect(pages).toHaveLength(3);
    expect(pages.map(count)).toEqual([250, 250, 100]);
    expect(wordsOf(pages)).toEqual(words(600));
  });

  test('keeps paragraphs whole and separated by a blank line', () => {
    const [first] = paginate(paragraphs(3, 40));
    expect(first.split('\n\n')).toHaveLength(3);
  });

  test('never goes past 350 words when paragraphs allow it', () => {
    const pages = paginate(paragraphs(10, 200));
    for (const page of pages) expect(count(page)).toBeLessThanOrEqual(350);
    expect(wordsOf(pages)).toEqual(words(2000));
  });

  test('splits a long paragraph with no punctuation into 250-word pages', () => {
    const pages = paginate(words(900).join(' '));
    expect(pages.map(count)).toEqual([250, 250, 250, 150]);
  });

  test('splits a long paragraph between Arabic sentences, not mid-sentence', () => {
    const sentence = (i: number) => `${words(30, i * 30).join(' ')}.`;
    const long = Array.from({ length: 15 }, (_, i) => sentence(i)).join(' '); // 450 words
    const pages = paginate(long);
    expect(pages.length).toBeGreaterThan(1);
    for (const page of pages.slice(0, -1)) expect(page.trimEnd()).toMatch(/[.؟!؛]$/);
    expect(wordsOf(pages).length).toBe(450);
  });

  test('Arabic question marks and semicolons end sentences too', () => {
    const long = Array.from({ length: 12 }, (_, i) => `${words(40, i * 40).join(' ')}${i % 2 ? '؟' : '؛'}`).join(' ');
    for (const page of paginate(long).slice(0, -1)) expect(page.trimEnd()).toMatch(/[؟؛]$/);
  });

  test('empty or whitespace-only text has no pages', () => {
    expect(paginate('')).toEqual([]);
    expect(paginate('  \n\n \t ')).toEqual([]);
  });

  test('a short text is one page, and single line breaks inside a paragraph become spaces', () => {
    expect(paginate('كان يا ما كان\nفي قديم الزمان')).toEqual(['كان يا ما كان في قديم الزمان']);
  });
});
