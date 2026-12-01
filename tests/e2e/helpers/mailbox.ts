import { readFile } from 'node:fs/promises';
import path from 'node:path';

export const EMAIL_FILE = path.resolve(process.cwd(), '.e2e/emails.jsonl');

type Mail = { to: string; subject: string; html: string; text: string; at: number };

async function readAll(): Promise<Mail[]> {
  try {
    const raw = await readFile(EMAIL_FILE, 'utf8');
    return raw
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line) as Mail);
  } catch {
    return [];
  }
}

export async function emailsTo(to: string): Promise<Mail[]> {
  return (await readAll()).filter((m) => m.to === to);
}

/** Waits for the newest email to `to` (optionally with a subject) and returns it with its first link. */
export async function readLastEmail(to: string, opts: { subject?: string; after?: number } = {}) {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    const mail = (await emailsTo(to))
      .filter((m) => (!opts.subject || m.subject === opts.subject) && (!opts.after || m.at > opts.after))
      .at(-1);
    if (mail) {
      const href = mail.html.match(/href="([^"]+)"/)?.[1]?.replace(/&amp;/g, '&');
      if (!href) throw new Error(`email to ${to} has no link`);
      return { ...mail, link: href };
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`no email to ${to}${opts.subject ? ` with subject "${opts.subject}"` : ''}`);
}
