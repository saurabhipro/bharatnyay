import { demoClosed } from "@/lib/demo";
import type { ImapConfig } from "@/data/mail";
import { checkImap, errorText, fetchInbox } from "@/lib/mail-server";

export async function POST(request: Request) {
  const closed = demoClosed();
  if (closed) return closed;
  const { imap, limit } = (await request.json().catch(() => ({}))) as { imap?: ImapConfig; limit?: number };
  const problem = checkImap(imap);
  if (problem || !imap) return Response.json({ ok: false, error: problem }, { status: 400 });

  try {
    const messages = await fetchInbox(imap, Math.min(Math.max(Number(limit) || 25, 1), 50));
    return Response.json({ ok: true, messages });
  } catch (error) {
    return Response.json({ ok: false, error: errorText(error) }, { status: 502 });
  }
}
