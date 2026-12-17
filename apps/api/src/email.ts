import nodemailer from "nodemailer";
import type { Config } from "./config.ts";

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
}

export interface Mailer {
  /** Never throws: an email problem must not lose an order. */
  send(message: EmailMessage): Promise<boolean>;
}

type Log = { info: (obj: object, msg: string) => void; error: (obj: object, msg: string) => void };

/**
 * Sends email through any SMTP server (Mailpit locally, Amazon SES on AWS).
 * Without SMTP_URL it only writes the email to the log, so local work and
 * tests run without an email server.
 */
export function createMailer(config: Pick<Config, "SMTP_URL" | "EMAIL_FROM">, log: Log): Mailer {
  if (!config.SMTP_URL) {
    return {
      async send(message) {
        log.info({ to: message.to, subject: message.subject }, "email skipped (SMTP_URL not set)");
        return false;
      },
    };
  }
  const transport = nodemailer.createTransport(config.SMTP_URL);
  return {
    async send(message) {
      try {
        await transport.sendMail({ from: config.EMAIL_FROM, ...message });
        log.info({ to: message.to, subject: message.subject }, "email sent");
        return true;
      } catch (error) {
        log.error({ err: error, to: message.to }, "email failed");
        return false;
      }
    },
  };
}

export function escapeHtml(s: string): string {
  return s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
}

/** Plain text in a simple HTML wrapper. */
export function preHtml(text: string): string {
  return `<pre style="font-family:system-ui,sans-serif;font-size:15px;white-space:pre-wrap">${escapeHtml(text)}</pre>`;
}
