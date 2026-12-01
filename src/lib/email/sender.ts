import { appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { Resend } from 'resend';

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
