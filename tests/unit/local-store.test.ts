import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { addLocalRead, clearLocal, loadLocal, LOCAL_PROGRESS_KEY, markImported, setLocalPosition } from '@/lib/reading/local-store';

const EMPTY = { v: 1, books: {}, days: {}, readTotal: 0 };

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
  };
}

const useStorage = (initial: Record<string, string> = {}) => vi.stubGlobal('localStorage', memoryStorage(initial));

beforeEach(() => useStorage());
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('guest progress in localStorage', () => {
  test('starts empty', () => {
    expect(loadLocal()).toEqual(EMPTY);
  });

  test('remembers the latest page of each book', () => {
    setLocalPosition('hayy', 3, 40, new Date('2026-12-01T10:00:00Z'));
    setLocalPosition('hayy', 5, 40, new Date('2026-12-01T10:05:00Z'));
    setLocalPosition('kalila', 1, 90, new Date('2026-12-01T10:06:00Z'));
    expect(loadLocal().books).toEqual({
      hayy: { page: 5, pageCount: 40, at: '2026-12-01T10:05:00.000Z' },
      kalila: { page: 1, pageCount: 90, at: '2026-12-01T10:06:00.000Z' },
    });
  });

  test('counts read pages per Riyadh day and in total', () => {
    addLocalRead(new Date('2026-12-01T20:59:00Z'));
    addLocalRead(new Date('2026-12-01T21:01:00Z'));
    addLocalRead(new Date('2026-12-01T22:00:00Z'));
    const local = loadLocal();
    expect(local.days).toEqual({ '2026-12-01': 1, '2026-12-02': 2 });
    expect(local.readTotal).toBe(3);
  });

  test('clearLocal forgets everything this browser read (after deleting the account)', () => {
    setLocalPosition('hayy', 3, 40, new Date());
    addLocalRead(new Date());
    clearLocal();
    expect(localStorage.getItem(LOCAL_PROGRESS_KEY)).toBeNull();
    expect(loadLocal()).toEqual(EMPTY);
  });

  test('clearLocal does not throw when storage is blocked', () => {
    vi.stubGlobal('localStorage', {
      removeItem: () => {
        throw new Error('blocked');
      },
    });
    expect(() => clearLocal()).not.toThrow();
  });

  test('markImported records the account the progress went to', () => {
    addLocalRead(new Date());
    markImported('user-1');
    expect(loadLocal()).toMatchObject({ readTotal: 1, importedFor: 'user-1' });
  });

  describe('broken or foreign data reads as empty (Review Focus 4)', () => {
    for (const [name, raw] of [
      ['bad JSON', '{bad json'],
      ['an unknown version', JSON.stringify({ v: 99, books: {}, days: {}, readTotal: 5 })],
      ['a wrong shape', JSON.stringify({ v: 1, books: { x: { page: 'two' } }, days: {}, readTotal: 1 })],
      ['a negative total', JSON.stringify({ v: 1, books: {}, days: {}, readTotal: -4 })],
      ['null', 'null'],
    ]) {
      test(name, () => {
        useStorage({ [LOCAL_PROGRESS_KEY]: raw });
        expect(loadLocal()).toEqual(EMPTY);
        // …and writing over it works.
        addLocalRead(new Date());
        expect(loadLocal().readTotal).toBe(1);
      });
    }

    test('a localStorage that throws (private mode) never crashes the reader', () => {
      const boom = () => {
        throw new Error('SecurityError');
      };
      vi.stubGlobal('localStorage', { getItem: boom, setItem: boom, removeItem: boom });
      expect(loadLocal()).toEqual(EMPTY);
      expect(() => setLocalPosition('hayy', 2, 10, new Date())).not.toThrow();
      expect(() => addLocalRead(new Date())).not.toThrow();
      expect(() => markImported('u')).not.toThrow();
    });

    test('no localStorage at all (server) reads as empty', () => {
      vi.stubGlobal('localStorage', undefined);
      expect(loadLocal()).toEqual(EMPTY);
    });
  });
});
