'use client';

import { useOptimistic, useSyncExternalStore } from 'react';
import { toggleShelfAction } from '@/app/(site)/my/actions';

type Shelf = 'want' | 'favorite';
type State = Record<Shelf, boolean>;
const noSubscribe = () => () => {};

const button =
  'inline-flex cursor-pointer items-center gap-2 rounded-full border-[1.5px] border-ochre px-4 py-1.5 text-lg text-ochre-ink hover:bg-sand-light aria-pressed:bg-ochre aria-pressed:font-bold aria-pressed:text-[#FFF6E6] disabled:cursor-wait';

/**
 * «أريد قراءته» and «المفضلة»: they flip at once and the server catches up. They stay
 * disabled for the moment before the page's script loads, so no press is lost.
 */
export function ShelfButtons({ slug, initial }: { slug: string; initial: State }) {
  const ready = useSyncExternalStore(noSubscribe, () => true, () => false);
  const [on, flip] = useOptimistic(initial, (state: State, shelf: Shelf) => ({ ...state, [shelf]: !state[shelf] }));

  async function act(form: FormData) {
    const shelf = form.get('shelf');
    if (shelf === 'want' || shelf === 'favorite') flip(shelf);
    await toggleShelfAction(form);
  }

  return (
    <form action={act} className="flex flex-wrap gap-2">
      <input type="hidden" name="slug" value={slug} />
      <button type="submit" name="shelf" value="want" aria-pressed={on.want} disabled={!ready} className={button}>
        <svg viewBox="0 0 24 24" className="size-5" fill={on.want ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M6 3h12v18l-6-4-6 4Z" strokeLinejoin="round" />
        </svg>
        أريد قراءته
      </button>
      <button type="submit" name="shelf" value="favorite" aria-pressed={on.favorite} disabled={!ready} className={button}>
        <svg viewBox="0 0 24 24" className="size-5" fill={on.favorite ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9Z" strokeLinejoin="round" />
        </svg>
        المفضلة
      </button>
    </form>
  );
}
