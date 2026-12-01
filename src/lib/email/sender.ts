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
