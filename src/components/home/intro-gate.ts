/**
 * Whether the first-visit intro plays is decided by a tiny inline script that runs
 * before first paint (so first-time visitors never see the homepage flash first):
 * it marks <html data-intro="pending">, and CSS covers the page with the sky colour
 * until <IntroScene /> mounts. No JS, a returning visitor, or reduced motion: no mark,
 * no cover. A CSS failsafe in globals.css drops the cover after 4 s regardless.
 */
export const INTRO_SEEN_KEY = 'kymk:intro-seen';
export const INTRO_ATTR = 'data-intro';

// Lives in the root layout's <head> (it runs before the body paints, and React never
// re-creates it on client navigation), so it acts on the homepage only.
export const introGateScript = `(function(){try{
if(location.pathname!=='/')return;
if(localStorage.getItem(${JSON.stringify(INTRO_SEEN_KEY)})||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
document.documentElement.setAttribute(${JSON.stringify(INTRO_ATTR)},'pending')}catch(e){}})();`;
