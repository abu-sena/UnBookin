import 'server-only';
import { Resend } from 'resend';
import messages from '@/messages/id.json';
import { format, notificationCopy, type NotificationVars } from './copy';
import type { EmailKind, NotificationEvent } from './types';
import { unsubscribeUrl } from './unsubscribe';

export type NotificationEmail = { subject: string; text: string; html: string };
export type EmailStatus = 'sent' | 'skipped' | 'failed';

const EMAIL_COPY = messages.notifications.email;

export function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!,
  );
}

function appBase(appUrl: string | undefined): string | null {
  const base = appUrl?.replace(/\/$/, '');
  return base ? base : null;
}

export function isEmailConfigured(appUrl: string | undefined): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM && appBase(appUrl));
}

export type BuildEmailInput = {
  event: NotificationEvent & { kind: EmailKind };
  userId: string;
  href: string;
  vars: NotificationVars;
  appUrl: string;
  secret?: string;
};

/** Subject + plain text + simple escaped HTML; the only user content is the escaped Unbook title. */
export function buildNotificationEmail(input: BuildEmailInput): NotificationEmail | null {
  const base = appBase(input.appUrl);
  if (!base) return null;
  const copy = notificationCopy(input.event.kind);
  const subject = format(copy.emailSubject, input.vars);
  const body = format(copy.emailBody, input.vars);
  const ctaUrl = `${base}${input.href}`;
  const unsubscribe = unsubscribeUrl(base, input.userId, input.event.kind, input.secret);

  const textLines = [EMAIL_COPY.greeting, body, ctaUrl, EMAIL_COPY.footer];
  if (unsubscribe) textLines.push(`${EMAIL_COPY.unsubscribe}: ${unsubscribe}`);
  textLines.push(`${EMAIL_COPY.manage}: ${base}/settings`);

  const htmlParts = [
    `<p>${escapeHtml(EMAIL_COPY.greeting)}</p>`,
    `<p>${escapeHtml(body)}</p>`,
    `<p><a href="${escapeHtml(ctaUrl)}">${escapeHtml(copy.cta)}</a></p>`,
    `<p>${escapeHtml(EMAIL_COPY.footer)}</p>`,
  ];
  if (unsubscribe) {
    htmlParts.push(
      `<p><a href="${escapeHtml(unsubscribe)}">${escapeHtml(EMAIL_COPY.unsubscribe)}</a></p>`,
    );
  }
  htmlParts.push(`<p><a href="${escapeHtml(`${base}/settings`)}">${escapeHtml(EMAIL_COPY.manage)}</a></p>`);

  return { subject, text: textLines.join('\n\n'), html: htmlParts.join('') };
}

export type SendEmailInput = {
  to: string;
  email: NotificationEmail;
  unsubscribe?: string | null;
};

/** Never throws; a vendor failure is reported as `failed` so `notify` can record it. */
export async function sendNotificationEmail(input: SendEmailInput): Promise<EmailStatus> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) return 'skipped';

  const headers: Record<string, string> = {};
  if (input.unsubscribe) {
    headers['List-Unsubscribe'] = `<${input.unsubscribe}>`;
    headers['List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click';
  }

  try {
    const result = await new Resend(apiKey).emails.send({
      from,
      to: input.to,
      subject: input.email.subject,
      text: input.email.text,
      html: input.email.html,
      headers: Object.keys(headers).length ? headers : undefined,
    });
    return result.error ? 'failed' : 'sent';
  } catch {
    return 'failed';
  }
}

export function unsubscribeLink(
  event: NotificationEvent & { kind: EmailKind },
  userId: string,
  appUrl: string,
  secret?: string,
): string | null {
  const base = appBase(appUrl);
  if (!base) return null;
  return unsubscribeUrl(base, userId, event.kind, secret);
}
