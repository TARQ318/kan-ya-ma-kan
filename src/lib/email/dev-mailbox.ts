import { readFile } from 'node:fs/promises';

export type DevMail = { to: string; subject: string; text: string; at: number; link: string | null };

/** The trial inbox exists only in `next dev` with the file transport — never in a build. */
export function devMailboxEnabled(env: { NODE_ENV?: string; EMAIL_TRANSPORT?: string }): boolean {
  return env.NODE_ENV === 'development' && env.EMAIL_TRANSPORT === 'file';
}

/** Emails written by the file transport, newest first, each with its first link. */
export async function readDevMailbox(file: string): Promise<DevMail[]> {
  let raw: string;
  try {
    raw = await readFile(file, 'utf8');
  } catch {
    return [];
  }
  return raw
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line) as { to: string; subject: string; text: string; html: string; at: number })
    .map(({ html, ...m }) => ({ ...m, link: html.match(/href="([^"]+)"/)?.[1]?.replace(/&amp;/g, '&') ?? null }))
    .reverse();
}
