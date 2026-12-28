import nodemailer from "nodemailer";
import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import type { ImapConfig, MailMessage, OutgoingMail, SmtpConfig } from "@/data/mail";

const TIMEOUT = 15_000;

function validPort(port: unknown) {
  const value = Number(port);
  return Number.isInteger(value) && value > 0 && value < 65536 ? value : null;
}

export function checkSmtp(config: Partial<SmtpConfig> | undefined): string | null {
  if (!config?.host?.trim()) return "SMTP host is required.";
  if (!validPort(config.port)) return "SMTP port must be between 1 and 65535.";
  if (!(config.fromEmail || config.user)?.includes("@")) return "Set a From email address.";
  return null;
}

export function transport(config: SmtpConfig) {
  return nodemailer.createTransport({
    host: config.host.trim(),
    port: Number(config.port),
    secure: config.security === "ssl",
    requireTLS: config.security === "starttls",
    ignoreTLS: config.security === "none",
    auth: config.user ? { user: config.user, pass: config.pass } : undefined,
    connectionTimeout: TIMEOUT,
    greetingTimeout: TIMEOUT,
    socketTimeout: TIMEOUT,
  });
}

export function sender(config: SmtpConfig) {
  const address = config.fromEmail || config.user;
  return config.fromName ? { name: config.fromName, address } : address;
}

export async function sendMail(config: SmtpConfig, mail: OutgoingMail) {
  const client = transport(config);
  const info = await client.sendMail({
    from: sender(config),
    replyTo: config.replyTo || undefined,
    to: mail.to,
    cc: mail.cc || undefined,
    subject: mail.subject,
    text: mail.body,
    inReplyTo: mail.inReplyTo || undefined,
    references: mail.inReplyTo || undefined,
    attachments: mail.attachments.map((file) => ({ filename: file.name, content: Buffer.from(file.base64, "base64") })),
  });
  return { messageId: info.messageId, accepted: info.accepted.map(String), rejected: info.rejected.map(String) };
}

export function checkImap(config: Partial<ImapConfig> | undefined): string | null {
  if (!config?.host?.trim()) return "IMAP host is required.";
  if (!validPort(config.port)) return "IMAP port must be between 1 and 65535.";
  if (!config.user || !config.pass) return "IMAP user and password are required.";
  return null;
}

export async function fetchInbox(config: ImapConfig, limit: number): Promise<MailMessage[]> {
  const client = new ImapFlow({
    host: config.host.trim(),
    port: Number(config.port),
    secure: config.secure,
    auth: { user: config.user, pass: config.pass },
    logger: false,
    connectionTimeout: TIMEOUT,
    greetingTimeout: TIMEOUT,
    socketTimeout: TIMEOUT * 2,
  });
  await client.connect();
  const messages: MailMessage[] = [];
  const lock = await client.getMailboxLock("INBOX");
  try {
    const total = client.mailbox ? client.mailbox.exists : 0;
    if (total > 0) {
      const range = `${Math.max(1, total - limit + 1)}:*`;
      for await (const item of client.fetch(range, { uid: true, flags: true, source: true })) {
        if (!item.source) continue;
        const parsed = await simpleParser(item.source);
        const from = parsed.from?.value[0];
        const list = (field: typeof parsed.to) => (Array.isArray(field) ? field : field ? [field] : []).map((entry) => entry.text).join(", ");
        const subject = parsed.subject ?? "(no subject)";
        const caseMatch = `${subject} ${parsed.text ?? ""}`.match(/SLH\/\d{4}\/(\d+)/);
        messages.push({
          id: `imap-${item.uid}-${parsed.messageId ?? item.seq}`,
          folder: "inbox",
          from: from?.address ?? "",
          fromName: from?.name || from?.address || "",
          to: list(parsed.to),
          cc: list(parsed.cc),
          subject,
          body: (parsed.text ?? "").trim(),
          date: (parsed.date ?? new Date()).toISOString(),
          read: Boolean(item.flags?.has("\\Seen")),
          starred: Boolean(item.flags?.has("\\Flagged")),
          caseId: caseMatch?.[1] ?? "",
          attachments: parsed.attachments.map((file) => ({ name: file.filename ?? "attachment", size: file.size })),
          status: "received",
          messageId: parsed.messageId ?? `<imap-${item.uid}@${config.host}>`,
          inReplyTo: parsed.inReplyTo ?? "",
        });
      }
    }
  } finally {
    lock.release();
    await client.logout().catch(() => undefined);
  }
  return messages.reverse();
}

export function errorText(error: unknown) {
  if (error instanceof Error) {
    const code = (error as Error & { code?: string; responseCode?: number }).code;
    return code ? `${error.message} (${code})` : error.message;
  }
  return "Unexpected mail error.";
}
