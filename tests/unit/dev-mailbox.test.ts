import { mkdtemp, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { devMailboxEnabled, readDevMailbox } from '@/lib/email/dev-mailbox';

describe('devMailboxEnabled', () => {
  test('only in development with the file transport', () => {
    expect(devMailboxEnabled({ NODE_ENV: 'development', EMAIL_TRANSPORT: 'file' })).toBe(true);
    expect(devMailboxEnabled({ NODE_ENV: 'production', EMAIL_TRANSPORT: 'file' })).toBe(false);
    expect(devMailboxEnabled({ NODE_ENV: 'development', EMAIL_TRANSPORT: 'resend' })).toBe(false);
    expect(devMailboxEnabled({ NODE_ENV: 'test', EMAIL_TRANSPORT: 'file' })).toBe(false);
  });
});

describe('readDevMailbox', () => {
  test('returns newest first with the first link of each email', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'kymk-mail-'));
    const file = path.join(dir, 'emails.jsonl');
    const mail = (to: string, at: number, href: string) =>
      JSON.stringify({ to, subject: 's', text: 't', html: `<a href="${href}">x</a>`, at });
    await writeFile(file, `${mail('a@x.com', 1, 'http://localhost:3000/a?x=1&amp;y=2')}\n${mail('b@x.com', 2, 'http://localhost:3000/b')}\n`);
    const list = await readDevMailbox(file);
    expect(list.map((m) => m.to)).toEqual(['b@x.com', 'a@x.com']);
    expect(list[1].link).toBe('http://localhost:3000/a?x=1&y=2');
  });

  test('a missing file is an empty mailbox', async () => {
    expect(await readDevMailbox(path.join(os.tmpdir(), 'kymk-does-not-exist.jsonl'))).toEqual([]);
  });
});
