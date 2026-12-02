import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createPageTimer } from '@/lib/reading/timer';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const setup = () => {
  const onCounted = vi.fn();
  return { onCounted, timer: createPageTimer({ onCounted }) };
};

describe('createPageTimer', () => {
  test('a page counts at exactly 15 seconds of visible time, not before', () => {
    const { onCounted, timer } = setup();
    timer.show(1);
    vi.advanceTimersByTime(14_999);
    expect(onCounted).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onCounted).toHaveBeenCalledExactlyOnceWith(1);
  });

  test('a page counts once, however long it stays open', () => {
    const { onCounted, timer } = setup();
    timer.show(1);
    vi.advanceTimersByTime(60_000);
    timer.hide();
    timer.show(1);
    vi.advanceTimersByTime(60_000);
    timer.dispose();
    expect(onCounted).toHaveBeenCalledTimes(1);
  });

  test('time while the tab is hidden does not count', () => {
    const { onCounted, timer } = setup();
    timer.show(1);
    vi.advanceTimersByTime(10_000);
    timer.hide();
    vi.advanceTimersByTime(60_000);
    expect(onCounted).not.toHaveBeenCalled();
    timer.show(1);
    vi.advanceTimersByTime(4_999);
    expect(onCounted).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onCounted).toHaveBeenCalledExactlyOnceWith(1);
  });

  test('flipping pages at 5 seconds each counts nothing', () => {
    const { onCounted, timer } = setup();
    for (const page of [1, 2, 3, 4]) {
      timer.show(page);
      vi.advanceTimersByTime(5_000);
    }
    timer.dispose();
    expect(onCounted).not.toHaveBeenCalled();
  });

  test('leaving a page after 15 seconds credits it, even if the timeout was delayed', () => {
    const onCounted = vi.fn();
    let clock = 0;
    // A throttled background tab: no timeout ever fires, only the clock moves.
    const timer = createPageTimer({ onCounted, now: () => clock, schedule: () => () => {} });
    timer.show(7);
    clock = 20_000;
    timer.hide();
    expect(onCounted).toHaveBeenCalledExactlyOnceWith(7);
  });

  test('nothing counts after dispose', () => {
    const { onCounted, timer } = setup();
    timer.show(1);
    vi.advanceTimersByTime(5_000);
    timer.dispose();
    vi.advanceTimersByTime(60_000);
    expect(onCounted).not.toHaveBeenCalled();
  });
});
