'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { INTRO_ATTR, INTRO_REPLAY_PARAM, INTRO_SEEN_KEY } from './intro-gate';
import './intro-scene.css';

type Phase = 'off' | 'closed' | 'open' | 'dive' | 'tunnel' | 'home';

// Timings from the approved mockup (ms).
const AUTO_OPEN = 2000;
const DIVE = 600;
const TUNNEL = 1350;
const HOME = 2450;
const UNMOUNT = HOME + 1100; // after the light fades out

const ORDER: Phase[] = ['off', 'closed', 'open', 'dive', 'tunnel', 'home'];
const reached = (phase: Phase, step: Phase) => ORDER.indexOf(phase) >= ORDER.indexOf(step);

function markSeen() {
  try {
    localStorage.setItem(INTRO_SEEN_KEY, '1');
  } catch {
    // Private mode or blocked storage: the intro may show again next time. Harmless.
  }
}

/**
 * First-visit intro: a closed Najdi mud-brick library whose door opens after 2 s (or on
 * click), pulls the reader in through the shelf arches, and fades onto the homepage,
 * which is already rendered underneath. Renders nothing on the server, and unmounts
 * completely when done, so it can never block taps.
 */
export function IntroScene() {
  const [phase, setPhase] = useState<Phase>('off');
  const current = useRef<Phase>('off');
  const timers = useRef<number[]>([]);
  const door = useRef<HTMLButtonElement>(null);

  const go = useCallback((next: Phase) => {
    current.current = next;
    setPhase(next);
  }, []);
  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);
  const after = useCallback(
    (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms)),
    [],
  );

  const enter = useCallback(() => {
    if (current.current !== 'closed') return;
    clearTimers();
    go('open');
    after(DIVE, () => go('dive'));
    after(TUNNEL, () => go('tunnel'));
    after(HOME, () => go('home'));
    after(UNMOUNT, () => go('off'));
  }, [after, clearTimers, go]);

  const skip = useCallback(() => {
    clearTimers();
    markSeen();
    go('off');
  }, [clearTimers, go]);

  // Start only if the pre-paint gate chose to play (first visit, motion allowed, JS on).
  useEffect(() => {
    if (document.documentElement.getAttribute(INTRO_ATTR) !== 'pending') return;
    markSeen();
    // A replay (/?intro=1) shouldn't replay again on reload: drop the parameter.
    const url = new URL(window.location.href);
    if (url.searchParams.has(INTRO_REPLAY_PARAM)) {
      url.searchParams.delete(INTRO_REPLAY_PARAM);
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    }
    // Reading the gate's DOM mark after mount is the point: rendering the scene during
    // hydration would mismatch the server HTML, which never contains it.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    go('closed');
    after(AUTO_OPEN, enter);
    return clearTimers;
  }, [after, clearTimers, enter, go]);

  const active = phase !== 'off';

  // While it plays: drop the pre-paint cover (the scene replaces it), lock scrolling, Escape skips.
  useEffect(() => {
    if (!active) return;
    const root = document.documentElement;
    root.removeAttribute(INTRO_ATTR); // only once the scene is on screen, so nothing flashes
    const overflow = root.style.overflow;
    root.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && skip();
    window.addEventListener('keydown', onKey);
    return () => {
      root.style.overflow = overflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [active, skip]);

  useEffect(() => {
    if (phase === 'closed') door.current?.focus({ preventScroll: true });
  }, [phase]);

  if (!active) return null;

  const stage = [
    'intro-stage',
    reached(phase, 'open') && 'intro-open',
    reached(phase, 'dive') && 'intro-dive',
    reached(phase, 'tunnel') && 'intro-in-tunnel',
    reached(phase, 'home') && 'intro-home',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div role="dialog" aria-modal="true" aria-label="مشهد الافتتاح" className={stage}>
      <div className="intro-scene">
        <div className="intro-sky" />
        <div className="intro-sun" />
        <div className="intro-dust" />
        <div className="intro-title-top">
          <p className="intro-name">كان يا ما كان</p>
          <p className="intro-tagline">مكتبة الحكايات والتاريخ</p>
        </div>

        <svg className="intro-ground" viewBox="0 0 1100 120" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 50 Q260 20 540 48 T1100 40 L1100 120 L0 120Z" fill="#D2B07A" />
          <path d="M0 84 Q300 60 640 86 T1100 78 L1100 120 L0 120Z" fill="#C49E66" />
        </svg>

        <div className="intro-building">
          <LibraryBuilding />
          <button ref={door} type="button" className="intro-door" aria-label="افتح باب المكتبة" onClick={enter}>
            <span className="intro-inside" />
            <span className="intro-leaf intro-leaf-l" />
            <span className="intro-leaf intro-leaf-r" />
            <span className="intro-crack" />
          </button>
          <div className="intro-hint" aria-hidden="true">
            اضغط على الباب لتدخل
          </div>
        </div>
      </div>

      <div className="intro-tunnel" aria-hidden="true">
        <div className="intro-ring" />
        <div className="intro-ring" />
        <div className="intro-ring" />
        <div className="intro-ring" />
        <div className="intro-ring" />
        <div className="intro-flash" />
      </div>

      <button type="button" className="intro-skip" onClick={skip}>
        تخطَّ
      </button>
    </div>
  );
}

/** The mud-brick library façade (static SVG from the approved mockup). */
function LibraryBuilding() {
  return (
    <svg viewBox="0 0 440 400" aria-hidden="true">
      <defs>
        <pattern id="intro-cren" width="22" height="16" patternUnits="userSpaceOnUse">
          <path d="M0 16 L11 0 L22 16Z" fill="#C4955F" />
        </pattern>
        <pattern id="intro-cren-dark" width="22" height="16" patternUnits="userSpaceOnUse">
          <path d="M0 16 L11 0 L22 16Z" fill="#A87A48" />
        </pattern>
        <linearGradient id="intro-wall" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#CFA16A" />
          <stop offset="1" stopColor="#B9894F" />
        </linearGradient>
      </defs>
      <ellipse cx="220" cy="402" rx="230" ry="10" fill="rgba(90,60,30,.25)" />
      {/* side towers */}
      <rect x="14" y="132" width="88" height="268" fill="#A87A48" />
      <rect x="14" y="116" width="88" height="16" fill="url(#intro-cren-dark)" />
      <rect x="338" y="132" width="88" height="268" fill="#A87A48" />
      <rect x="338" y="116" width="88" height="16" fill="url(#intro-cren-dark)" />
      <path d="M44 220 L44 196 Q58 178 72 196 L72 220Z M368 220 L368 196 Q382 178 396 196 L396 220Z" fill="#5C4128" />
      <path d="M44 300 L44 276 Q58 258 72 276 L72 300Z M368 300 L368 276 Q382 258 396 276 L396 300Z" fill="#5C4128" />
      {/* main block */}
      <rect x="88" y="78" width="264" height="322" fill="url(#intro-wall)" />
      <rect x="88" y="62" width="264" height="16" fill="url(#intro-cren)" />
      {/* triangle vents */}
      <g fill="#6E4B2C">
        <path d="M118 112 L126 98 L134 112Z" />
        <path d="M148 112 L156 98 L164 112Z" />
        <path d="M276 112 L284 98 L292 112Z" />
        <path d="M306 112 L314 98 L322 112Z" />
      </g>
      {/* plaque */}
      <rect x="150" y="126" width="140" height="40" rx="3" fill="#E9D8B6" stroke="#6E4B2C" strokeWidth="2" />
      <text x="220" y="154" textAnchor="middle" fontWeight="700" fontSize="21" fill="#3B2A1C">
        دار الحكايات
      </text>
      {/* door surround */}
      <path d="M160 400 L160 250 Q160 194 220 178 Q280 194 280 250 L280 400Z" fill="#8E6238" />
      <path d="M170 400 L170 250 Q170 205 220 190 Q270 205 270 250 L270 400Z" fill="#3B2A1C" />
      {/* lamps */}
      <g>
        <circle cx="140" cy="250" r="16" fill="rgba(255,226,150,.45)" />
        <rect x="134" y="242" width="12" height="18" rx="2" fill="#6E4B2C" />
        <rect x="137" y="246" width="6" height="10" fill="#FFE2A0" />
      </g>
      <g>
        <circle cx="300" cy="250" r="16" fill="rgba(255,226,150,.45)" />
        <rect x="294" y="242" width="12" height="18" rx="2" fill="#6E4B2C" />
        <rect x="297" y="246" width="6" height="10" fill="#FFE2A0" />
      </g>
      {/* step */}
      <rect x="150" y="392" width="140" height="8" fill="#9C7043" />
    </svg>
  );
}
