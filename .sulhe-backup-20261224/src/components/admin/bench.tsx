"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Award, Check, Gavel, Plus, RotateCcw, Scale, ScrollText, Trash2 } from "lucide-react";
import { useRegistry } from "@/components/admin/store";
import { chatId } from "@/data/chat";
import { milestoneName, type CaseFile, type HearingLine } from "@/data/registry";
import { putBlob } from "@/lib/blobs";
import { money } from "@/lib/currency";
import { localePath, type Locale } from "@/lib/paths";
import { parseWhen } from "@/lib/slots";

function tx(locale: Locale, en: string, ar: string) {
  return locale === "ar" ? ar : en;
}

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

type Kind = "interim" | "award" | "minutes";

type Paper = { preamble: string; clauses: string[]; close: string };

type Cause = { file: CaseFile; line: HearingLine; when: Date };

function paperFor(file: CaseFile, kind: Kind, locale: Locale, hearing: string): Paper {
  const date = new Date().toLocaleDateString(locale === "ar" ? "ar" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
  const claim = money(file.claim);
  if (locale === "ar") {
    if (kind === "award") {
      return {
        preamble: "بعد سماع الأطراف، تقرر الهيئة:",
        clauses: ["تُقبل المطالبة بالقدر الثابت في الملف.", "يؤدي المدعى عليه المبلغ المستحق خلال 14 يوماً من هذا الحكم.", "يتحمل كل طرف مصاريفه."],
        close: `هذا الحكم نهائي فيما فصل فيه.\nصدر في ${file.seat} بتاريخ ${date}.\n${file.arbitrator || "المحكم"}`,
      };
    }
    if (kind === "minutes") {
      return {
        preamble: `انعقدت ${hearing} بالفيديو. تسجّل الهيئة ما يلي:`,
        clauses: ["تم استدعاء الأطراف للحضور عن بُعد.", `مبلغ المطالبة ${claim}.`, "تُدوَّن أي توجيهات أدناه قبل إقفال المحضر."],
        close: `أُقفلت الجلسة بتاريخ ${date}. يتبع أمر مكتوب عند الاقتضاء.`,
      };
    }
    return {
      preamble: "تأمر الهيئة بما يلي:",
      clauses: ["يقدم المدعى عليه رده خلال 7 أيام من هذا الأمر.", "يتبادل الطرفان المستندات التي يستندان إليها قبل الجلسة التالية.", "يسري هذا الأمر فوراً ويبقى إلى حين الحكم النهائي."],
      close: `صدر بتاريخ ${date}.`,
    };
  }
  if (kind === "award") {
    return {
      preamble: "Having heard the parties, the tribunal decides:",
      clauses: [
        "The claim is allowed to the extent shown on the file.",
        "The respondent shall pay the sum found due within 14 days of this award.",
        "Each party bears its own costs of the reference.",
      ],
      close: `This award is final on the matters decided.\nIssued at ${file.seat} on ${date}.\n${file.arbitrator || "Sole arbitrator"}`,
    };
  }
  if (kind === "minutes") {
    return {
      preamble: `${hearing} was held by video. The tribunal records:`,
      clauses: ["The parties were called to attend remotely.", `The claim is ${claim}.`, "Any directions are written below before the minute is closed."],
      close: `The hearing then closed on ${date}. A written order follows if one is required.`,
    };
  }
  return {
    preamble: "The tribunal orders:",
    clauses: [
      "The respondent shall file a reply within 7 days of this order.",
      "The parties shall exchange the documents they rely on before the next sitting.",
      "This order takes effect at once and stands until the final award.",
    ],
    close: `Issued on ${date}.`,
  };
}

function serialize(file: CaseFile, kind: Kind, locale: Locale, paper: Paper) {
  const title = locale === "ar" ? (kind === "award" ? "حكم نهائي" : kind === "minutes" ? "محضر الجلسة" : "أمر مؤقت") : kind === "award" ? "FINAL AWARD" : kind === "minutes" ? "HEARING MINUTES" : "INTERIM ORDER";
  const clauses = paper.clauses.map((line) => line.trim()).filter(Boolean);
  return [
    title,
    "",
    locale === "ar" ? `في القضية ${file.caseNumber}` : `In the matter of ${file.caseNumber}`,
    `${file.claimant} ${locale === "ar" ? "ضد" : "v"} ${file.customer}`,
    locale === "ar" ? `أمام ${file.arbitrator || "المحكم"} · المقر: ${file.seat}` : `Before ${file.arbitrator || "the sole arbitrator"} · Seat: ${file.seat}`,
    "",
    paper.preamble.trim(),
    "",
    ...clauses.map((line, index) => `${index + 1}. ${line}`),
    "",
    paper.close.trim(),
  ].join("\n");
}

export function orderTemplate(file: CaseFile, kind: "interim" | "award", locale: Locale) {
  return serialize(file, kind, locale, paperFor(file, kind, locale, ""));
}

function LineBox({ value, label, onChange }: { value: string; label: string; onChange: (value: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return <textarea ref={ref} rows={1} aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} />;
}

type Desk = {
  locale: Locale;
  causes: Cause[];
  heading: string;
  dayNote: string;
  stats: { key: string; value: number; label: string }[];
  pick: string;
  setPick: (id: string) => void;
  roomId: string;
  code: HearingLine["code"];
  file: CaseFile;
  hearing: string;
  kind: Kind;
  setKind: (kind: Kind) => void;
  paper: Paper;
  edit: (patch: Partial<Paper>) => void;
  dirty: boolean;
  restore: () => void;
  submit: () => void;
  saving: boolean;
  done: boolean;
  openPdf: () => void;
};

const DeskCtx = createContext<Desk | null>(null);

function useDesk() {
  const desk = useContext(DeskCtx);
  if (!desk) throw new Error("Hearing desk is missing");
  return desk;
}

export function HearingDesk({ locale, roomId, code, children }: { locale: Locale; roomId: string; code: HearingLine["code"]; children: ReactNode }) {
  const registry = useRegistry();
  const room = registry.cases.find((item) => item.id === roomId);
  const [pick, setPick] = useState(roomId);
  const [kind, setKind] = useState<Kind>("interim");
  const [paper, setPaper] = useState<Paper>({ preamble: "", clauses: [], close: "" });
  const [dirty, setDirty] = useState(false);
  const [doneKey, setDoneKey] = useState("");
  const [saving, setSaving] = useState(false);

  const board = useMemo(() => {
    if (!room) return { list: [] as Cause[], day: null as Date | null };
    const here = room.hearings.find((line) => line.code === code);
    const anchor = parseWhen(here?.when ?? "") ?? new Date();
    const now = new Date();
    const rows: Cause[] = [];
    for (const item of registry.cases) {
      if (room.arbitrator && item.arbitrator !== room.arbitrator && item.id !== room.id) continue;
      for (const line of item.hearings) {
        const when = parseWhen(line.when);
        if (!when) continue;
        const inRoom = item.id === room.id && line.code === code;
        if (!inRoom && line.outcome !== "Listed" && line.outcome !== "Heard") continue;
        rows.push({ file: item, line, when });
      }
    }
    rows.sort((a, b) => a.when.getTime() - b.when.getTime());
    const today = rows.filter((row) => sameDay(row.when, now));
    const sittingDay = rows.filter((row) => sameDay(row.when, anchor));
    const dayRows = today.length ? today : sittingDay.length ? sittingDay : rows;
    const list = dayRows.slice();
    const roomRow = rows.find((row) => row.file.id === room.id && row.line.code === code);
    if (roomRow && !list.some((row) => row.file.id === roomRow.file.id && row.line.code === roomRow.line.code)) list.unshift(roomRow);
    return { list, day: dayRows[0]?.when ?? null };
  }, [registry.cases, room, code]);
  const causes = board.list;

  const file = registry.cases.find((item) => item.id === pick) ?? room;
  const fileRef = useRef(file);
  fileRef.current = file;
  const active = causes.find((row) => row.file.id === file?.id);
  const hearing = file ? milestoneName[locale][active?.line.code ?? code] : "";
  const headingDate = board.day;
  const isToday = headingDate ? sameDay(headingDate, new Date()) : false;
  const heading = headingDate
    ? headingDate.toLocaleDateString(locale === "ar" ? "ar" : "en-GB", { weekday: "long", day: "numeric", month: "short" })
    : tx(locale, "Cause list", "جدول القضايا");

  const settled = (item: CaseFile) => item.milestone === "award" || item.awards.some((line) => line.pod !== "na" && Boolean(line.body));
  const ordered = (item: CaseFile) => item.interim.some((line) => line.pod !== "na");
  const stats = [
    { key: "lined", value: causes.length, label: tx(locale, "Lined up", "مدرجة") },
    { key: "heard", value: causes.filter((row) => row.line.outcome === "Heard").length, label: tx(locale, "Heard", "انعقدت") },
    { key: "orders", value: causes.filter((row) => ordered(row.file) && !settled(row.file)).length, label: tx(locale, "Orders", "أوامر") },
    { key: "settled", value: causes.filter((row) => settled(row.file)).length, label: tx(locale, "Settled", "محسومة") },
  ];

  useEffect(() => {
    const current = fileRef.current;
    if (!current) return;
    setPaper(paperFor(current, kind, locale, hearing));
    setDirty(false);
    setDoneKey("");
  }, [file?.id, kind, locale, hearing]);

  if (!room || !file) return null;
  const sitting = file;

  const edit = (patch: Partial<Paper>) => {
    setPaper((current) => ({ ...current, ...patch }));
    setDirty(true);
    setDoneKey("");
  };

  const text = () => serialize(sitting, kind, locale, paper);

  async function submit() {
    if (!text().trim() || saving) return;
    if (kind === "minutes") {
      setSaving(true);
      const body = text();
      const blob = new Blob([body], { type: "text/plain;charset=utf-8" });
      const uploadId = chatId();
      await putBlob(uploadId, blob);
      registry.addUpload(sitting.id, {
        id: uploadId,
        name: `${sitting.caseNumber.replaceAll("/", "-")}-minutes.txt`,
        size: blob.size,
        type: blob.type,
        category: "Other",
        note: `${hearing} minutes`,
        uploadedBy: registry.viewer?.name || "Arbitrator",
        uploadedAt: new Date().toISOString(),
      });
      registry.notify(tx(locale, `Minutes saved on ${sitting.caseNumber}.`, `حُفظ المحضر على ${sitting.caseNumber}.`));
      setSaving(false);
      setDirty(false);
      setDoneKey(`${sitting.id}:minutes`);
      return;
    }
    registry.issueRuling(sitting.id, kind, text());
    registry.notify(tx(locale, `${kind === "award" ? "Award" : "Interim order"} recorded on ${sitting.caseNumber}.`, `سُجّل ${kind === "award" ? "الحكم" : "الأمر المؤقت"} على ${sitting.caseNumber}.`));
    setDirty(false);
    setDoneKey(`${sitting.id}:${kind}`);
  }

  const desk: Desk = {
    locale,
    causes,
    heading,
    dayNote: isToday ? tx(locale, "Today, by time", "اليوم حسب الوقت") : tx(locale, "By time", "حسب الوقت"),
    stats,
    pick,
    setPick,
    roomId,
    code,
    file: sitting,
    hearing,
    kind,
    setKind,
    paper,
    edit,
    dirty,
    restore: () => {
      setPaper(paperFor(sitting, kind, locale, hearing));
      setDirty(false);
    },
    submit: () => void submit(),
    saving,
    done: doneKey === `${sitting.id}:${kind}` && !dirty,
    openPdf: () =>
      registry.openDoc(
        kind === "award"
          ? { caseId: sitting.id, kind: "award", code: "award", title: "Final award" }
          : { caseId: sitting.id, kind: "interim", title: sitting.interim.find((line) => line.body)?.title || "Interim order 1" },
      ),
  };

  return <DeskCtx.Provider value={desk}>{children}</DeskCtx.Provider>;
}

export function DeskStats() {
  const { stats } = useDesk();
  return (
    <div className="hr-cockpit" aria-label="Sitting totals">
      {stats.map((item) => (
        <div key={item.key} className="hr-stat" data-key={item.key}>
          <b>{item.value}</b>
          <span>{item.label}</span>
        </div>
      ))}
    </div>
  );
}

export function CauseRail() {
  const { locale, causes, heading, dayNote, file, setPick, roomId, code } = useDesk();
  return (
    <aside className="hr-rail" aria-label={tx(locale, "Today's cases", "قضايا اليوم")}>
      <header>
        <b>{heading}</b>
        <small>
          {dayNote} · {tx(locale, `${causes.length} case${causes.length === 1 ? "" : "s"}`, `${causes.length} قضايا`)}
        </small>
      </header>
      <ol>
        {causes.map((row) => {
          const on = row.file.id === file.id;
          const awarded = row.file.milestone === "award" || row.file.awards.some((line) => line.pod !== "na" && Boolean(line.body));
          const ordered = row.file.interim.some((line) => line.pod !== "na");
          const heard = row.line.outcome === "Heard";
          const mark = awarded ? "award" : ordered ? "order" : heard ? "heard" : "listed";
          const markLabel = awarded
            ? tx(locale, "Settled", "محسومة")
            : ordered
              ? tx(locale, "Order", "أمر")
              : heard
                ? tx(locale, "Heard", "انعقدت")
                : tx(locale, "Listed", "مدرجة");
          return (
            <li key={`${row.file.id}-${row.line.code}`}>
              <button type="button" data-on={on} onClick={() => setPick(row.file.id)}>
                <time>{row.when.toLocaleTimeString(locale === "ar" ? "ar" : "en-GB", { hour: "2-digit", minute: "2-digit" })}</time>
                <span>
                  <strong>
                    {row.file.caseNumber}
                    {row.file.id === roomId && row.line.code === code ? <em>{tx(locale, "In this room", "في هذه القاعة")}</em> : null}
                  </strong>
                  <small>
                    {row.file.claimant} · {row.file.customer}
                  </small>
                </span>
                <i data-mark={mark}>{markLabel}</i>
              </button>
            </li>
          );
        })}
        {!causes.length ? <li className="hr-rail-empty">{tx(locale, "No sittings on this day.", "لا جلسات في هذا اليوم.")}</li> : null}
      </ol>
    </aside>
  );
}

const KINDS: { id: Kind; en: string; ar: string }[] = [
  { id: "interim", en: "Interim order", ar: "أمر مؤقت" },
  { id: "award", en: "Award", ar: "حكم" },
  { id: "minutes", en: "Hearing minutes", ar: "محضر الجلسة" },
];

export function OrderDesk() {
  const desk = useDesk();
  const { locale, file, hearing, kind, setKind, paper, edit, dirty, restore, submit, saving, done, openPdf } = desk;
  const title = locale === "ar" ? (kind === "award" ? "حكم نهائي" : kind === "minutes" ? "محضر الجلسة" : "أمر مؤقت") : kind === "award" ? "Final award" : kind === "minutes" ? "Hearing minutes" : "Interim order";
  const action = kind === "award" ? tx(locale, "Pass award", "إصدار الحكم") : kind === "minutes" ? tx(locale, "Save minutes", "حفظ المحضر") : tx(locale, "Pass order", "إصدار الأمر");
  return (
    <aside className="hr-order" aria-label={tx(locale, "Pass an order", "إصدار أمر")}>
      <div className="hr-kinds hr-ruling">
        {KINDS.map((item) => (
          <button key={item.id} type="button" data-on={kind === item.id} onClick={() => setKind(item.id)}>
            {item.id === "award" ? <Award size={14} /> : item.id === "minutes" ? <ScrollText size={14} /> : <Scale size={14} />}
            {tx(locale, item.en, item.ar)}
          </button>
        ))}
      </div>
      <div className="hr-order-scroll">
        <article className="hr-sheet">
          <header className="hr-sheet-bar">
            <div>
              <b>{title}</b>
              <small>{hearing}</small>
            </div>
            <Link href={localePath(locale, `/workspace/matters/${file.id}`)} title={tx(locale, "Open case", "فتح القضية")}>
              {file.caseNumber}
            </Link>
          </header>
          <dl className="hr-sheet-meta">
            <div>
              <dt>{tx(locale, "Case", "القضية")}</dt>
              <dd>{file.caseNumber}</dd>
            </div>
            <div>
              <dt>{tx(locale, "Claim", "المطالبة")}</dt>
              <dd>{money(file.claim)}</dd>
            </div>
            <div>
              <dt>{tx(locale, "Claimant", "المدعي")}</dt>
              <dd>{file.claimant}</dd>
            </div>
            <div>
              <dt>{tx(locale, "Respondent", "المدعى عليه")}</dt>
              <dd>{file.customer}</dd>
            </div>
            <div>
              <dt>{tx(locale, "Seat", "المقر")}</dt>
              <dd>{file.seat}</dd>
            </div>
            <div>
              <dt>{tx(locale, "Arbitrator", "المحكم")}</dt>
              <dd>{file.arbitrator || "—"}</dd>
            </div>
          </dl>
          <div className="hr-sheet-body">
            <p className="hr-matter">
              {tx(locale, "In the matter of", "في القضية")} {file.caseNumber}
              <br />
              {file.claimant} {tx(locale, "v", "ضد")} {file.customer}
            </p>
            <LineBox label={tx(locale, "Opening", "الافتتاح")} value={paper.preamble} onChange={(preamble) => edit({ preamble })} />
            <ol>
              {paper.clauses.map((clause, index) => (
                <li key={index}>
                  <LineBox
                    label={tx(locale, `Clause ${index + 1}`, `البند ${index + 1}`)}
                    value={clause}
                    onChange={(value) => edit({ clauses: paper.clauses.map((item, at) => (at === index ? value : item)) })}
                  />
                  {paper.clauses.length > 1 ? (
                    <button
                      type="button"
                      title={tx(locale, "Remove clause", "حذف البند")}
                      onClick={() => edit({ clauses: paper.clauses.filter((_, at) => at !== index) })}
                    >
                      <Trash2 size={13} />
                    </button>
                  ) : null}
                </li>
              ))}
            </ol>
            <button type="button" className="hr-add" onClick={() => edit({ clauses: [...paper.clauses, ""] })}>
              <Plus size={13} /> {tx(locale, "Add a clause", "إضافة بند")}
            </button>
            <LineBox label={tx(locale, "Closing", "الختام")} value={paper.close} onChange={(close) => edit({ close })} />
          </div>
        </article>
      </div>
      <footer className="hr-order-bar">
        <button type="button" className="dk-btn" disabled={!dirty} onClick={restore}>
          <RotateCcw size={14} /> {tx(locale, "Template", "القالب")}
        </button>
        <button type="button" className="dk-btn solid" disabled={saving || !paper.clauses.some((line) => line.trim())} onClick={submit}>
          {done ? <Check size={14} /> : <Gavel size={14} />}
          {saving ? tx(locale, "Saving…", "جارٍ الحفظ…") : done ? tx(locale, `Recorded on ${file.caseNumber}`, `سُجّل على ${file.caseNumber}`) : action}
        </button>
        {done && kind !== "minutes" ? (
          <button type="button" className="dk-btn" onClick={openPdf}>
            {tx(locale, "Open PDF", "فتح PDF")}
          </button>
        ) : null}
      </footer>
    </aside>
  );
}
