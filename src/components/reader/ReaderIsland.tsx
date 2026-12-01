'use client';

import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { addLocalRead, loadLocal, setLocalPosition } from '@/lib/reading/local-store';
import { createPageTimer } from '@/lib/reading/timer';
import { SignUpNudge } from './SignUpNudge';

const NUDGE_AFTER_PAGES = 10;
const NUDGE_DISMISSED_KEY = 'kymk:nudge-dismissed-at';
const NUDGE_QUIET_MS = 14 * 24 * 60 * 60 * 1000;
const CHANGE_EVENT = 'kymk:progress';
let closedThisVisit = false; // for browsers that refuse to store the close

const subscribe = (onChange: () => void) => {
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => window.removeEventListener(CHANGE_EVENT, onChange);
};

/** A guest with 10 read pages who hasn't closed the invitation in the last 14 days. */
function guestShouldBeInvited(): boolean {
  if (closedThisVisit || loadLocal().readTotal < NUDGE_AFTER_PAGES) return false;
  try {
    const at = Date.parse(localStorage.getItem(NUDGE_DISMISSED_KEY) ?? '');
    return !(Date.now() - at < NUDGE_QUIET_MS);
  } catch {
    return true;
  }
}

/**
 * Keeps the reader's place and counts read pages, with no save button: the page is saved the
 * moment it opens, and it counts once it has been visible for 15 seconds (hidden-tab time
 * doesn't count). Guests are invited to sign up after 10 read pages.
 */
export function ReaderIsland({ slug, page, pageCount, signedIn }: { slug: string; page: number; pageCount: number; signedIn: boolean }) {
  const invite = useSyncExternalStore(subscribe, guestShouldBeInvited, () => false) && !signedIn;

  useEffect(() => {
    setLocalPosition(slug, page, pageCount, new Date());

    const timer = createPageTimer({
      onCounted: () => {
        addLocalRead(new Date());
        window.dispatchEvent(new Event(CHANGE_EVENT));
      },
    });
    const sync = () => (document.visibilityState === 'visible' ? timer.show(page) : timer.hide());
    const leave = () => timer.hide();

    sync();
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('pagehide', leave);
    return () => {
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('pagehide', leave);
      timer.dispose();
    };
  }, [slug, page, pageCount]);

  const closeInvite = useCallback(() => {
    closedThisVisit = true;
    try {
      localStorage.setItem(NUDGE_DISMISSED_KEY, new Date().toISOString());
    } catch {
      // Private mode: closed for this visit only.
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  if (!invite) return null;
  return (
    <>
      {/* Room under the page, so «التالية» can scroll clear of the card on a phone. */}
      <div aria-hidden="true" className="h-56 shrink-0" />
      <SignUpNudge next={`/read/${slug}/${page}`} onClose={closeInvite} />
    </>
  );
}
