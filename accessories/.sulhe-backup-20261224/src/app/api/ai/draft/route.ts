import { demoClosed } from "@/lib/demo";
import type { Transcript } from "@/data/chat";
import type { CaseFile } from "@/data/registry";
import { DRAFT_KINDS, draftPrompt, type DraftKind } from "@/lib/draft";

export async function POST(request: Request) {
  const closed = demoClosed();
  if (closed) return closed;
  const key = process.env.OPENAI_API_KEY;
  if (!key) return Response.json({ ok: false, error: "No AI key configured." }, { status: 501 });

  const { kind, file, transcript, lang } = (await request.json().catch(() => ({}))) as {
    kind?: DraftKind;
    file?: CaseFile;
    transcript?: Transcript;
    lang?: "en" | "ar";
  };
  if (!kind || !DRAFT_KINDS.includes(kind) || !file || !transcript?.lines?.length) {
    return Response.json({ ok: false, error: "Send a case, a transcript and a draft kind." }, { status: 400 });
  }

  const prompt = draftPrompt(kind, file, transcript, lang === "ar" ? "ar" : "en");
  try {
    const response = await fetch(`${process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1"}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
        temperature: 0.2,
        messages: [
          { role: "system", content: prompt.system },
          { role: "user", content: prompt.user },
        ],
      }),
    });
    const data = await response.json();
    const text: string | undefined = data?.choices?.[0]?.message?.content;
    if (!response.ok || !text) return Response.json({ ok: false, error: data?.error?.message ?? "The AI service did not return a draft." }, { status: 502 });
    return Response.json({ ok: true, text });
  } catch (error) {
    return Response.json({ ok: false, error: error instanceof Error ? error.message : "AI request failed." }, { status: 502 });
  }
}
