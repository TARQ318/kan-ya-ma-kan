import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { createTestDb, type TestDb } from '../helpers/test-db';
import { createMemorySender, createThrottledSender, type MemorySender } from '@/lib/email/sender';

let t: TestDb;
let inner: MemorySender;
beforeEach(async () => {
  t = await createTestDb();
  inner = createMemorySender();
});
afterEach(async () => {
  await t.close();
});

const msg = (to: string) => ({ to, subject: 's', html: '<p>h</p>', text: 't' });

describe('createThrottledSender (security audit run-1: email quota)', () => {
  test('one address gets at most `perRecipient` emails an hour; other addresses are not affected', async () => {
    let now = Date.parse('2026-12-03T10:00:00Z');
    const sender = createThrottledSender(inner, t.db, { perRecipient: 3, perDay: 100, now: () => now });
    for (let i = 0; i < 5; i++) await sender.send(msg('victim@example.com'));
    await sender.send(msg('other@example.com'));
    expect(inner.sent.map((m) => m.to)).toEqual(['victim@example.com', 'victim@example.com', 'victim@example.com', 'other@example.com']);

    // An hour later the address can receive again.
    now += 61 * 60 * 1000;
    await sender.send(msg('victim@example.com'));
    expect(inner.sent).toHaveLength(5);
  });

  test('the whole site stops at `perDay` emails until the next day, below the provider quota', async () => {
    let now = Date.parse('2026-12-03T10:00:00Z');
    const sender = createThrottledSender(inner, t.db, { perRecipient: 5, perDay: 2, now: () => now });
    for (const to of ['a@example.com', 'b@example.com', 'c@example.com']) await sender.send(msg(to));
    expect(inner.sent.map((m) => m.to)).toEqual(['a@example.com', 'b@example.com']);

    now += 24 * 60 * 60 * 1000;
    await sender.send(msg('c@example.com'));
    expect(inner.sent).toHaveLength(3);
  });

  test('addresses are counted case-insensitively', async () => {
    const sender = createThrottledSender(inner, t.db, { perRecipient: 1, perDay: 100 });
    await sender.send(msg('Ali@Example.com'));
    await sender.send(msg('ali@example.com'));
    expect(inner.sent).toHaveLength(1);
  });
});
