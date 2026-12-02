/**
 * Reader display preferences (font size and night mode), kept per browser. They live on
 * <html> as data attributes so CSS can theme the reader, and a tiny script in the root
 * <head> applies them before the first paint (no white flash for night readers).
 */
export type ReaderTheme = 'day' | 'night';
export type ReaderSize = 's' | 'm' | 'l';
export type ReaderPrefs = { theme: ReaderTheme; size: ReaderSize };

export const READER_PREFS_KEY = 'kymk:reader-prefs';
export const READER_PREFS_EVENT = 'kymk:reader-prefs';
export const DEFAULT_PREFS: ReaderPrefs = { theme: 'day', size: 'm' };

const isTheme = (v: unknown): v is ReaderTheme => v === 'day' || v === 'night';
const isSize = (v: unknown): v is ReaderSize => v === 's' || v === 'm' || v === 'l';

export const readerPrefsScript = `(function(){try{
if(location.pathname.indexOf('/read/')!==0)return;
var p=JSON.parse(localStorage.getItem(${JSON.stringify(READER_PREFS_KEY)})||'{}'),r=document.documentElement;
r.setAttribute('data-reader-theme',p.theme==='night'?'night':'day');
r.setAttribute('data-reader-size',p.size==='s'||p.size==='l'?p.size:'m')}catch(e){}})();`;

/** Saved preferences, or the defaults when storage is empty, broken or blocked. */
export function storedPrefs(): ReaderPrefs {
  try {
    const raw = JSON.parse(localStorage.getItem(READER_PREFS_KEY) ?? '{}') as Partial<ReaderPrefs>;
    return { theme: isTheme(raw.theme) ? raw.theme : 'day', size: isSize(raw.size) ? raw.size : 'm' };
  } catch {
    return DEFAULT_PREFS;
  }
}

/** What the page currently shows (read from <html>). */
export function currentPrefs(): ReaderPrefs {
  const root = document.documentElement;
  const theme = root.getAttribute('data-reader-theme');
  const size = root.getAttribute('data-reader-size');
  return { theme: isTheme(theme) ? theme : 'day', size: isSize(size) ? size : 'm' };
}

export function applyPrefs(prefs: ReaderPrefs, save = true) {
  const root = document.documentElement;
  root.setAttribute('data-reader-theme', prefs.theme);
  root.setAttribute('data-reader-size', prefs.size);
  if (save) {
    try {
      localStorage.setItem(READER_PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // Private mode: the choice lasts for this visit only.
    }
  }
  window.dispatchEvent(new Event(READER_PREFS_EVENT));
}
