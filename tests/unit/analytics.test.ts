import { describe, expect, it } from 'vitest';
import { privateView } from '@/lib/analytics/private-view';

const view = (url: string) => ({ type: 'pageview' as const, url });

describe('privateView', () => {
  it('keeps the page but drops what was typed in the address (search words, tokens)', () => {
    expect(privateView(view('https://www.readkanyamakan.com/search?q=%D8%A7%D9%84%D8%B3%D9%8A%D8%B1%D8%A9'))).toEqual(
      view('https://www.readkanyamakan.com/search'),
    );
    expect(privateView(view('https://www.readkanyamakan.com/auth/reset?token=abc#top'))).toEqual(
      view('https://www.readkanyamakan.com/auth/reset'),
    );
  });

  it('leaves a plain page as it is', () => {
    expect(privateView(view('https://www.readkanyamakan.com/books/hayy-ibn-yaqzan'))).toEqual(
      view('https://www.readkanyamakan.com/books/hayy-ibn-yaqzan'),
    );
  });

  it('does not count the admin panel, so the owner is not counted as a reader', () => {
    expect(privateView(view('https://www.readkanyamakan.com/admin'))).toBeNull();
    expect(privateView(view('https://www.readkanyamakan.com/admin/books/x'))).toBeNull();
    expect(privateView(view('https://www.readkanyamakan.com/administrator'))).not.toBeNull();
  });
});
