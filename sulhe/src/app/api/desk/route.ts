import { demoClosed } from "@/lib/demo";
import { loadDeskState, saveDeskState } from "@/lib/db";

export async function GET() {
  const closed = demoClosed();
  if (closed) return closed;
  try {
    const data = await loadDeskState();
    return Response.json({ ok: true, data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Database unavailable";
    return Response.json({ ok: false, error: message, data: null }, { status: 503 });
  }
}

export async function PUT(request: Request) {
  const closed = demoClosed();
  if (closed) return closed;
  try {
    const body = (await request.json().catch(() => null)) as { data?: unknown } | null;
    if (!body || typeof body !== "object" || body.data == null || typeof body.data !== "object") {
      return Response.json({ ok: false, error: "Expected { data: object }" }, { status: 400 });
    }
    await saveDeskState(body.data);
    return Response.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Database unavailable";
    return Response.json({ ok: false, error: message }, { status: 503 });
  }
}
