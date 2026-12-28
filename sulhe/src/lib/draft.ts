import { BRAND_AR, BRAND_LATIN } from "@/lib/brand";
import { milestoneName, type CaseFile } from "@/data/registry";
import type { Transcript, TranscriptLine } from "@/data/chat";
import { money } from "@/lib/currency";

export const DRAFT_KINDS = ["minutes", "notice", "award"] as const;
export type DraftKind = (typeof DRAFT_KINDS)[number];
type Lang = "en" | "ar";

export const draftName: Record<Lang, Record<DraftKind, string>> = {
  en: { minutes: "Hearing minutes", notice: "Notice of next hearing", award: "Draft award" },
  ar: { minutes: "محضر الجلسة", notice: "إخطار بالجلسة التالية", award: "مسودة الحكم" },
};

const AGREE = /\b(agree[sd]?|accept(s|ed)?|consent(s|ed)?|settle(d|ment)?|undertak(e|es|ing)|admit(s|ted)?|confirm(s|ed)?)\b|اتفق|موافق|نقبل|يقر|تسوية|نؤكد/i;
const DIRECT = /\b(shall|must|direct(s|ed|ion)?|order(s|ed)?|within|deadline|submit|file|serve|pay|by \d)\b|يجب|خلال|يُلزم|تقديم|سداد|يأمر/i;
const DISPUTE = /\b(dispute[sd]?|den(y|ies|ied)|object(s|ion)?|reject(s|ed)?|contest(s|ed)?|not liable|never received)\b|نعترض|ننكر|نرفض|غير مسؤول|لم نستلم/i;
const MONEY = /(?:AED|INR|Dhs?\.?|Rs\.?|₹|د\.إ)\s?[\d,]+(?:\.\d+)?|[\d,]+(?:\.\d+)?\s?(?:AED|INR|dirhams?|rupees?|درهم|روبية)/gi;
const DATE =
  /\b\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?(?:\s+\d{4})?\b|\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b|\b(?:within|in)\s+\d+\s+(?:days?|weeks?)\b/gi;

const unique = (items: string[]) => [...new Set(items.map((item) => item.trim()))].filter(Boolean);

export function transcriptStamp(offset: number) {
  const s = Math.max(0, Math.round(offset / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

const quote = (line: TranscriptLine) => `[${transcriptStamp(line.offset)}] ${line.speaker}: ${line.text}`;

function day(iso: string, lang: Lang) {
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-AE" : "en-GB", { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso));
}

export function analyse(transcript: Transcript) {
  const lines = transcript.lines.filter((line) => line.text.trim());
  const speakers = unique(lines.map((line) => line.speaker));
  return {
    lines,
    speakers,
    agreed: lines.filter((line) => AGREE.test(line.text) && !DISPUTE.test(line.text)),
    directions: lines.filter((line) => DIRECT.test(line.text)),
    disputed: lines.filter((line) => DISPUTE.test(line.text)),
    amounts: unique(lines.flatMap((line) => line.text.match(MONEY) ?? [])),
    dates: unique(lines.flatMap((line) => line.text.match(DATE) ?? [])),
    bySpeaker: speakers.map((speaker) => ({ speaker, said: lines.filter((line) => line.speaker === speaker) })),
  };
}

const list = (items: string[], none: string) => (items.length ? items.map((item) => `  • ${item}`).join("\n") : `  • ${none}`);

/** Rule-based draft used when no AI key is configured; always marked for the arbitrator to review. */
export function draftLocal(kind: DraftKind, file: CaseFile, transcript: Transcript, lang: Lang) {
  const a = analyse(transcript);
  const ar = lang === "ar";
  const hearing = milestoneName[lang][transcript.code];
  const held = day(transcript.startedAt, lang);
  const minutes = Math.max(1, Math.round((new Date(transcript.endedAt).getTime() - new Date(transcript.startedAt).getTime()) / 60000));
  const head = [
    `${draftName[lang][kind].toUpperCase()} — ${ar ? "مسودة للمراجعة" : "DRAFT FOR REVIEW"}`,
    "",
    `${ar ? "رقم القضية" : "Case"}: ${file.caseNumber}`,
    `${ar ? "المدعي" : "Claimant"}: ${file.lender}`,
    `${ar ? "المدعى عليه" : "Respondent"}: ${file.customer}`,
    `${ar ? "المحكّم" : "Arbitrator"}: ${file.arbitrator}`,
    `${ar ? "مقر التحكيم" : "Seat"}: ${file.seat} · ${ar ? "القانون الحاكم" : "Governing law"}: ${file.governing}`,
    `${ar ? "الجلسة" : "Hearing"}: ${hearing} · ${held} · ${minutes} ${ar ? "دقيقة" : "min"} · ${ar ? "عن بُعد بالفيديو" : "remote, by video"}`,
    "",
  ];
  const none = ar ? "لم يُسجَّل شيء في النص" : "Nothing recorded in the transcript";
  const amounts = a.amounts.length ? a.amounts.join(", ") : money(file.claim);

  if (kind === "minutes") {
    return [
      ...head,
      ar ? "1. الحضور" : "1. Present",
      list(a.speakers, none),
      "",
      ar ? "2. ما اتُّفق عليه" : "2. Points agreed",
      list(a.agreed.map(quote), none),
      "",
      ar ? "3. النقاط المتنازع عليها" : "3. Points in dispute",
      list(a.disputed.map(quote), none),
      "",
      ar ? "4. التوجيهات والمواعيد" : "4. Directions and deadlines",
      list(a.directions.map(quote), none),
      "",
      `${ar ? "المبالغ المذكورة" : "Amounts mentioned"}: ${a.amounts.join(", ") || "—"}`,
      `${ar ? "التواريخ المذكورة" : "Dates mentioned"}: ${a.dates.join(", ") || "—"}`,
      "",
      ar ? "5. النص الكامل" : "5. Full transcript",
      a.lines.map(quote).join("\n"),
    ].join("\n");
  }

  if (kind === "notice") {
    const next = transcript.code === "hearing_1" ? "hearing_2" : "hearing_3";
    return [
      ...head,
      `${ar ? "إلى" : "To"}: ${file.customer}${file.email ? ` <${file.email}>` : ""}`,
      "",
      ar
        ? `انعقدت ${hearing} في هذه القضية بتاريخ ${held}. يُخطَر الطرفان بأن ${milestoneName.ar[next]} ستُعقد عن بُعد بالفيديو في موعد ستؤكده أمانة السجل${a.dates.length ? ` (المواعيد المذكورة في الجلسة: ${a.dates.join("، ")})` : ""}.`
        : `${hearing} in this matter was held on ${held}. The parties are notified that ${milestoneName.en[next]} will be held remotely by video on a date the registry will confirm${a.dates.length ? ` (dates raised at the hearing: ${a.dates.join(", ")})` : ""}.`,
      "",
      ar ? "التوجيهات الصادرة في الجلسة:" : "Directions given at the hearing:",
      list(a.directions.map((line) => line.text), ar ? "لا توجيهات إضافية" : "No further directions"),
      "",
      ar ? "ما اتفق عليه الطرفان:" : "Matters the parties agreed:",
      list(a.agreed.map((line) => line.text), none),
      "",
      ar
        ? `المبلغ محل المطالبة: ${amounts}. في حال عدم الحضور، يجوز للمحكّم المضي في نظر القضية وإصدار حكم بناءً على المستندات المقدمة.`
        : `Amount in issue: ${amounts}. If a party does not attend, the arbitrator may proceed and decide the matter on the documents filed.`,
      "",
      ar ? `صادر عن أمانة سجل ${BRAND_AR} نيابةً عن ${file.arbitrator}` : `Issued by the ${BRAND_LATIN} registry on behalf of ${file.arbitrator}`,
    ].join("\n");
  }

  const terms = unique(a.agreed.flatMap((line) => line.text.match(DATE) ?? []));
  const owed = unique(a.agreed.flatMap((line) => line.text.match(MONEY) ?? []));
  const payable = owed.length ? owed.join(", ") : amounts;
  return [
    ...head,
    ar ? "1. الأطراف والإجراءات" : "1. Parties and procedure",
    ar
      ? `   أُحيل هذا النزاع بموجب اتفاقية التمويل رقم ${file.loanNumber || "—"}. انعقدت ${hearing} عن بُعد بتاريخ ${held} وسُجّلت وقائعها.`
      : `   This dispute was referred under finance agreement ${file.loanNumber || "—"}. ${hearing} was held remotely on ${held} and recorded.`,
    "",
    ar ? "2. أقوال الأطراف" : "2. Submissions",
    ...a.bySpeaker.flatMap(({ speaker, said }) => [`  ${speaker}:`, ...said.slice(0, 6).map((line) => `    – ${line.text}`)]),
    "",
    ar ? "3. ما أقرّ به الطرفان" : "3. Matters admitted or agreed",
    list(a.agreed.map((line) => line.text), none),
    "",
    ar ? "4. المسائل المتنازع عليها" : "4. Issues in dispute",
    list(a.disputed.map((line) => line.text), none),
    "",
    ar ? "5. الحكم" : "5. Award",
    ar
      ? `   بعد الاطلاع على المستندات وما دار في الجلسة، يُلزم المدعى عليه ${file.customer} بأن يؤدي إلى المدعي ${file.lender} مبلغ ${payable}${terms.length ? ` وفق المواعيد التالية: ${terms.join("، ")}` : " خلال 30 يوماً من تاريخ هذا الحكم"}.`
      : `   Having considered the documents and the hearing, the Respondent ${file.customer} shall pay the Claimant ${file.lender} ${payable}${terms.length ? `, as agreed at the hearing (${terms.join(", ")})` : " within 30 days of this award"}.`,
    ar ? "   يتحمل كل طرف تكاليفه ما لم يُقرر خلاف ذلك." : "   Each party bears its own costs unless otherwise ordered.",
    "",
    ar ? "[تُستكمل الأسباب ويوقّع المحكّم قبل الإصدار]" : "[Reasons to be completed and signed by the arbitrator before issue]",
    "",
    `${file.arbitrator}`,
    ar ? "المحكّم" : "Arbitrator",
  ].join("\n");
}

/** Prompt for the server-side model; the local draft is passed as the structure to follow. */
export function draftPrompt(kind: DraftKind, file: CaseFile, transcript: Transcript, lang: Lang) {
  const facts = {
    case: file.caseNumber,
    claimant: file.lender,
    respondent: file.customer,
    arbitrator: file.arbitrator,
    seat: file.seat,
    governingLaw: file.governing,
    financeAgreement: file.loanNumber,
    claim: money(file.claim),
    hearing: milestoneName.en[transcript.code],
    heldOn: transcript.startedAt,
  };
  return {
    system:
      "You draft documents for a private online arbitration service (not a court or government body). " +
      "Use only facts in the transcript and case data; never invent amounts, dates or admissions. " +
      "Where something is missing, write a bracketed placeholder. Mark the document as a draft for the arbitrator's review. " +
      `Write in ${lang === "ar" ? "formal Arabic" : "formal English"}, plain text, no markdown.`,
    user: [
      `Draft: ${draftName.en[kind]}.`,
      `Case data: ${JSON.stringify(facts)}`,
      "Transcript:",
      transcript.lines.map(quote).join("\n"),
      "",
      "Follow this structure (a rule-based first pass you may improve):",
      draftLocal(kind, file, transcript, lang),
    ].join("\n"),
  };
}
