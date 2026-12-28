import { demoClosed } from "@/lib/demo";
import type { SmtpConfig } from "@/data/mail";
import { checkSmtp, errorText, sendMail, transport } from "@/lib/mail-server";

export async function POST(request: Request) {
  const closed = demoClosed();
  if (closed) return closed;
  const { smtp, to } = (await request.json().catch(() => ({}))) as { smtp?: SmtpConfig; to?: string };
  const problem = checkSmtp(smtp);
  if (problem || !smtp) return Response.json({ ok: false, error: problem }, { status: 400 });
  if (!to?.includes("@")) return Response.json({ ok: false, error: "Enter a recipient for the test email." }, { status: 400 });

  try {
    await transport(smtp).verify();
    const result = await sendMail(smtp, {
      to,
      cc: "",
      subject: "Ṣulḥ test email",
      body: `This is a test from the Ṣulḥ registry.\n\nServer: ${smtp.host}:${smtp.port} (${smtp.security})\nSent: ${new Date().toUTCString()}\n\nIf you can read this, outgoing mail is working.`,
      caseId: "",
      inReplyTo: "",
      attachments: [],
    });
    return Response.json({ ok: true, ...result });
  } catch (error) {
    return Response.json({ ok: false, error: errorText(error) }, { status: 502 });
  }
}
