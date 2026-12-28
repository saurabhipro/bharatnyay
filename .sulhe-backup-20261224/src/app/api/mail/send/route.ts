import { demoClosed } from "@/lib/demo";
import type { OutgoingMail, SmtpConfig } from "@/data/mail";
import { checkSmtp, errorText, sendMail } from "@/lib/mail-server";

const MAX_ATTACHMENTS = 10 * 1024 * 1024;

export async function POST(request: Request) {
  const closed = demoClosed();
  if (closed) return closed;
  const { smtp, mail } = (await request.json().catch(() => ({}))) as { smtp?: SmtpConfig; mail?: OutgoingMail };
  const problem = checkSmtp(smtp);
  if (problem || !smtp) return Response.json({ ok: false, error: problem }, { status: 400 });
  if (!mail?.to?.includes("@")) return Response.json({ ok: false, error: "Add at least one recipient." }, { status: 400 });
  const size = (mail.attachments ?? []).reduce((total, file) => total + file.base64.length * 0.75, 0);
  if (size > MAX_ATTACHMENTS) return Response.json({ ok: false, error: "Attachments are over 10 MB." }, { status: 413 });

  try {
    const result = await sendMail(smtp, { ...mail, attachments: mail.attachments ?? [] });
    return Response.json({ ok: true, ...result });
  } catch (error) {
    return Response.json({ ok: false, error: errorText(error) }, { status: 502 });
  }
}
