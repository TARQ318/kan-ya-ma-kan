import { randomUUID } from 'node:crypto';
import { appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { sql } from 'drizzle-orm';
import { Resend } from 'resend';
import type { Db } from '@/lib/db/client';
import { rateLimit } from '@/lib/db/schema';

export type EmailMessage = { to: string; subject: string; html: string; text: string };

export interface EmailSender {
  send(msg: EmailMessage): Promise<void>;
}

export type MemorySender = EmailSender & { sent: EmailMessage[] };

export function createResendSender(apiKey: string, from: string): EmailSender {
  const resend = new Resend(apiKey);
  return {
    async send(msg) {
      const { error } = await resend.emails.send({ from, ...msg });
      if (error) throw new Error(`Resend failed: ${error.message}`);
    },
  };
}

const HOUR_MS = 60 * 60 * 1000;

/** Resend's free plan allows 100 emails a day; the live site stops a little below it. */
export const RESEND_DAILY_CAP = 90;

/** The rate_limit key that counts the whole site's account emails on a UTC day (`YYYY-MM-DD`). */
export const mailDayKey = (day: string) => `mail:day:${day}`;

/** Counts one use of `key` in a fixed window (in the rate_limit table, under a `mail:` key) and returns the count. */
async function countUse(db: Db, key: string, windowMs: number, now: number): Promise<number> {
  const [row] = await db
    .insert(rateLimit)
    .values({ id: randomUUID(), key, count: 1, lastRequest: now })
    .onConflictDoUpdate({
      target: rateLimit.key,
      set: {
        count: sql`case when ${rateLimit.lastRequest} <= ${now - windowMs} then 1 else ${rateLimit.count} + 1 end`,
        lastRequest: sql`case when ${rateLimit.lastRequest} <= ${now - windowMs} then ${now} else ${rateLimit.lastRequest} end`,
      },
    })
    .returning({ count: rateLimit.count });
  return row.count;
}

/**
 * Account emails are sent on anonymous requests (sign-up, resend link, password reset), so the
 * public can spend them. This caps each address (no inbox flooding) and the whole site per day,
 * below the provider's free quota. A message over a cap is dropped quietly: the requester sees the
 * same reply as always (security audit run-1).
 */
export function createThrottledSender(
  inner: EmailSender,
  db: Db,
  opts: { perRecipient: number; perDay: number; now?: () => number },
): EmailSender {
  const now = opts.now ?? Date.now;
  return {
    async send(msg) {
      const at = now();
      const to = msg.to.trim().toLowerCase();
      if ((await countUse(db, `mail:to:${to}`, HOUR_MS, at)) > opts.perRecipient) return;
      const day = new Date(at).toISOString().slice(0, 10);
      if ((await countUse(db, mailDayKey(day), 2 * 24 * HOUR_MS, at)) > opts.perDay) {
        console.warn(`email: daily cap of ${opts.perDay} reached, not sending`);
        return;
      }
      await inner.send(msg);
    },
  };
}

/** Keeps messages in memory. For development and tests only. */
export function createMemorySender(): MemorySender {
  const sent: EmailMessage[] = [];
  return {
    sent,
    async send(msg) {
      sent.push(msg);
    },
  };
}

/** Appends each message as a JSON line. Local and e2e only (refused on the live deployment by env.ts). */
export function createFileSender(file: string): EmailSender {
  return {
    async send(msg) {
      await mkdir(path.dirname(file), { recursive: true });
      await appendFile(file, `${JSON.stringify({ ...msg, at: Date.now() })}\n`, 'utf8');
    },
  };
}
