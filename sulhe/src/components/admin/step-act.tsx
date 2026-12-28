"use client";

import { useEffect, useState } from "react";
import { Check, FileText, Scale, UploadCloud, Video, X } from "lucide-react";
import { JoinMenu } from "@/components/admin/join";
import { Modal, useFlowConfirm } from "@/components/admin/kit";
import { useRegistry } from "@/components/admin/store";
import { useLocale, useT } from "@/components/admin/i18n";
import type { CaseFile, CaseUpload, UploadCategory } from "@/data/registry";
import { choiceWord, plainName, sequenceFrom, type BpmnDiagram, type BpmnNode } from "@/lib/bpmn";
import { getBlob, MAX_FILE, putBlob } from "@/lib/blobs";
import { money } from "@/lib/currency";

export type StepKind = "upload" | "review" | "decide" | "hearing" | "interim" | "award" | "serve" | "wait" | "appoint" | "disclose" | "letter" | "note";

const CHANNELS = ["Post", "Email", "WhatsApp", "SMS", "Call"] as const;

export function stepKind(node: BpmnNode, branches: number): StepKind {
  const name = node.name;
  if (branches > 1 || node.kind === "gateway") return "decide";
  if (/conduct hearing/i.test(name)) return "hearing";
  if (/pass and sign award|\baward\b/i.test(name) && !/serve/i.test(name)) return "award";
  if (/sec\s*17|interim|ex-parte order/i.test(name) && !/serve/i.test(name)) return "interim";
  if (/scrutin|review/i.test(name)) return "review";
  if (node.kind === "task" && /\b(upload|file)\b/i.test(name)) return "upload";
  if (node.kind === "timer") return "wait";
  if (node.kind === "send" || /^serve\b/i.test(name)) return "serve";
  if (/appoint arbitrator/i.test(name)) return "appoint";
  if (/disclos/i.test(name)) return "disclose";
  if (/^issue\b/i.test(name)) return "letter";
  return "note";
}

export function stepButton(kind: StepKind, t: (en: string, ar: string) => string) {
  if (kind === "upload") return t("Upload and next", "ارفع وتابع");
  if (kind === "review") return t("Review file", "راجع الملف");
  if (kind === "decide") return t("Decide", "قرار");
  if (kind === "hearing") return t("Hold hearing", "اعقد الجلسة");
  if (kind === "award") return t("Pass award", "أصدر الحكم");
  if (kind === "interim") return t("Pass order", "أصدر الأمر");
  if (kind === "serve") return t("Serve now", "بلّغ الآن");
  if (kind === "wait") return t("Record the wait", "سجّل الانتظار");
  if (kind === "appoint") return t("Appoint", "عيّن");
  if (kind === "disclose") return t("Record disclosure", "سجّل الإفصاح");
  if (kind === "letter") return t("Issue letter", "أصدر الكتاب");
  return t("Complete step", "أكمل الخطوة");
}

function paperFor(node: BpmnNode): { en: string; category: UploadCategory } {
  if (/disclos/i.test(node.name)) return { en: "Section 12 disclosure", category: "Pleading" };
  if (/loan|upload case/i.test(node.name)) return { en: "Case and loan documents", category: "Statement of account" };
  if (/statement of claim|\bsoc\b/i.test(node.name)) return { en: "Statement of claim and interim application", category: "Pleading" };
  if (/evidence|affidavit/i.test(node.name)) return { en: "Evidence affidavit", category: "Evidence" };
  return { en: plainName(node.name), category: "Other" };
}

function hearingCode(name: string) {
  if (/hearing\s*3/i.test(name)) return "hearing_3";
  if (/hearing\s*2/i.test(name)) return "hearing_2";
  return "hearing_1";
}

function StepPreview({ upload }: { upload: CaseUpload | null }) {
  const t = useT();
  const [url, setUrl] = useState("");

  useEffect(() => {
    if (!upload) return;
    let alive = true;
    let current = "";
    getBlob(upload.id).then((blob) => {
      if (!alive) return;
      if (!blob) return;
      current = URL.createObjectURL(blob);
      setUrl(current);
    });
    return () => {
      alive = false;
      if (current) URL.revokeObjectURL(current);
    };
  }, [upload]);

  if (!upload) return null;
  if (!url) return <p className="sa-quiet">{t("Opening the file…", "جارٍ فتح الملف…")}</p>;
  if (upload.type.startsWith("image/")) {
    // Local blob preview. Next's image optimizer cannot fetch it.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt={upload.name} className="sa-image" />;
  }
  return <iframe title={upload.name} src={url} className="sa-frame" />;
}

export function StepAct({ file, node, diagram, onClose }: { file: CaseFile; node: BpmnNode; diagram: BpmnDiagram; onClose: () => void }) {
  const registry = useRegistry();
  const { askConfirm, dialog } = useFlowConfirm();
  const t = useT();
  const locale = useLocale();
  const outs = sequenceFrom(diagram, node.id);
  const kind = stepKind(node, outs.length);
  const paper = paperFor(node);
  const latest = [...(file.files ?? [])].sort((a, b) => (a.uploadedAt < b.uploadedAt ? 1 : -1))[0] ?? null;
  const arbitrators = registry.users.filter((user) => user.active && user.role === "arbitrator");
  const named = CHANNELS.filter((item) => node.name.toLowerCase().includes(item.toLowerCase()));
  const [note, setNote] = useState(() => {
    if (kind === "award") return t(`The tribunal awards ${file.lender} ${money(file.claim)} against ${file.customer}, with the costs of the arbitration.`, `تحكم الهيئة لـ ${file.lender} بمبلغ ${money(file.claim)} على ${file.customer} مع مصاريف التحكيم.`);
    if (kind === "interim") return t(`Status quo over loan ${file.loanNumber}. ${file.customer} shall not dispose of the secured asset until the next hearing. Claim ${money(file.claim)}.`, `الإبقاء على الوضع الراهن للقرض ${file.loanNumber}. يُمنع ${file.customer} من التصرف في المال المرهون حتى الجلسة التالية. المطالبة ${money(file.claim)}.`);
    if (kind === "disclose") return t("No conflict under Section 12. The arbitrator can act.", "لا تعارض بموجب المادة 12. يمكن للمحكم المباشرة.");
    if (kind === "letter" && /commence/i.test(node.name)) return t(`Arbitration in ${file.caseNumber} is commenced against ${file.customer} for ${money(file.claim)}.`, `يُبدأ التحكيم في ${file.caseNumber} ضد ${file.customer} بمبلغ ${money(file.claim)}.`);
    if (kind === "letter") return t(`Issued to ${file.customer} in ${file.caseNumber}. Loan ${file.loanNumber}.`, `صدر إلى ${file.customer} في ${file.caseNumber}. القرض ${file.loanNumber}.`);
    if (kind === "wait") return t(`The ${node.waitDays ?? 0}-day wait has run. The case moves on.`, `انتهت مهلة ${node.waitDays ?? 0} يوماً. تنتقل القضية.`);
    return "";
  });
  const [choice, setChoice] = useState<"yes" | "no">("yes");
  const [edgeId, setEdgeId] = useState(outs.find((edge) => choiceWord(edge.name).word === "yes")?.id ?? outs[0]?.id ?? "");
  const [outcome, setOutcome] = useState<"appeared" | "absent" | "adjourned">("appeared");
  const [channels, setChannels] = useState<string[]>(named.length ? [...named] : ["Email"]);
  const [arbitrator, setArbitrator] = useState(file.arbitrator || arbitrators[0]?.name || "");
  const [picked, setPicked] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const step = plainName(node.name);
  const who = registry.viewer?.name ?? "Registry";
  const log = (() => {
    if (kind === "upload") return picked.length ? t(`${paper.en} uploaded: ${picked.map((item) => item.name).join(", ")}. ${note}`.trim(), `رُفع ${paper.en}: ${picked.map((item) => item.name).join("، ")}. ${note}`.trim()) : "";
    if (kind === "review") return choice === "yes" ? t(`Case file approved${latest ? ` (${latest.name})` : ""}. ${note}`.trim(), `اعتُمد ملف القضية${latest ? ` (${latest.name})` : ""}. ${note}`.trim()) : t(`Returned for correction. ${note || "Documents are missing."}`, `أُعيد للتصحيح. ${note || "المستندات ناقصة."}`);
    if (kind === "decide") {
      const edge = outs.find((item) => item.id === edgeId);
      const word = edge ? choiceWord(edge.name) : { word: "other" as const, detail: "" };
      return t(`Decision on ${step}: ${word.word === "yes" ? "Yes" : word.word === "no" ? "No" : edge?.name || "Continue"}${word.detail ? ` (${word.detail})` : ""}. ${note}`.trim(), `قرار في ${step}: ${word.word === "yes" ? "نعم" : word.word === "no" ? "لا" : edge?.name || "متابعة"}. ${note}`.trim());
    }
    if (kind === "hearing") {
      const held = outcome === "appeared" ? t("The borrower appeared.", "حضر المقترض.") : outcome === "absent" ? t("The borrower did not appear.", "لم يحضر المقترض.") : t("The hearing was adjourned.", "أُجّلت الجلسة.");
      return t(`${step}. ${held} ${note}`.trim(), `${step}. ${held} ${note}`.trim());
    }
    if (kind === "award") return t(`Final award passed. ${note}`, `صدر الحكم النهائي. ${note}`);
    if (kind === "interim") return t(`Interim order passed. ${note}`, `صدر الأمر المؤقت. ${note}`);
    if (kind === "serve") return t(`${step} served by ${channels.join(", ") || "the platform"}. ${note}`.trim(), `بُلّغ ${step} عبر ${channels.join("، ") || "المنصة"}. ${note}`.trim());
    if (kind === "wait") return note || t(`Wait of ${node.waitDays ?? 0} days recorded as complete.`, `سُجّلت مهلة ${node.waitDays ?? 0} يوماً كمكتملة.`);
    if (kind === "appoint") return t(`Arbitrator appointed: ${arbitrator}. ${note}`.trim(), `عُيّن المحكم: ${arbitrator}. ${note}`.trim());
    if (kind === "disclose") return t(`Section 12 disclosure recorded${picked.length ? `: ${picked.map((item) => item.name).join(", ")}` : ""}. ${note}`, `سُجّل إفصاح المادة 12${picked.length ? `: ${picked.map((item) => item.name).join("، ")}` : ""}. ${note}`);
    if (kind === "letter") return t(`${step} issued. ${note}`, `صدر ${step}. ${note}`);
    return t(`${step} completed. ${note}`.trim(), `اكتملت ${step}. ${note}`.trim());
  })();

  const blocked = busy || ((kind === "interim" || kind === "award" || kind === "disclose" || kind === "letter") && !note.trim()) || (kind === "appoint" && !arbitrator) || (kind === "serve" && !channels.length) || (kind === "decide" && !edgeId);

  async function confirm() {
    if (blocked) return;
    setBusy(true);
    setError("");
    try {
      if ((kind === "upload" || kind === "disclose") && picked.length) {
        const tooBig = picked.filter((item) => item.size > MAX_FILE);
        if (tooBig.length === picked.length) {
          setError(t("Each file must be under 15 MB.", "يجب أن يكون كل ملف أقل من 15 ميغابايت."));
          setBusy(false);
          return;
        }
        for (const item of picked.filter((fileItem) => fileItem.size <= MAX_FILE)) {
          const id = `f-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
          await putBlob(id, item);
          registry.addUpload(file.id, {
            id,
            name: item.name,
            size: item.size,
            type: item.type || "application/octet-stream",
            category: paper.category,
            note: note.trim(),
            uploadedBy: who,
            uploadedAt: new Date().toLocaleString(locale === "ar" ? "ar-AE" : "en-GB", { dateStyle: "medium", timeStyle: "short" }),
            flowNodeId: node.id,
          });
        }
      }
      if (kind === "appoint") registry.assignStaff(file.id, { arbitrator });
      if (kind === "interim" || kind === "award") registry.issueRuling(file.id, kind === "award" ? "award" : "interim", note.trim());
      if (kind === "hearing" && outcome === "adjourned") {
        registry.logActivity(file.id, log);
        onClose();
        return;
      }
      const pickedEdge = kind === "decide" ? edgeId : undefined;
      const branch = kind === "review" ? choice : kind === "hearing" ? (outcome === "absent" ? "no" : "yes") : kind === "decide" ? choiceWord(outs.find((item) => item.id === edgeId)?.name ?? "").word : undefined;
      registry.completeStep(file.id, { log, flowId: pickedEdge, choice: branch === "yes" || branch === "no" ? branch : undefined });
      onClose();
    } catch {
      setError(t("The browser refused to store this file.", "رفض المتصفح حفظ هذا الملف."));
      setBusy(false);
    }
  }

  const lead =
    kind === "upload"
      ? t(`Add the ${paper.en.toLowerCase()} for ${file.caseNumber}. It is kept on the case and in the log.`, `أضف ${paper.en} للقضية ${file.caseNumber}. يُحفظ على القضية وفي السجل.`)
      : kind === "review"
        ? t("Read the file, then approve it or send it back with what is missing.", "اقرأ الملف، ثم اعتمده أو أعده مع بيان النقص.")
        : kind === "decide"
          ? t("This choice is stored on the case and takes that branch.", "يُحفظ هذا الاختيار على القضية ويسلك ذلك الفرع.")
          : kind === "hearing"
            ? t("Join the sitting, record who appeared, and keep the minutes on the case.", "انضم إلى الجلسة، وسجّل الحضور، واحفظ المحضر على القضية.")
            : kind === "award"
              ? t("The operative part is saved as the award on this case.", "يُحفظ المنطوق كحكم على هذه القضية.")
              : kind === "interim"
                ? t("The operative part is saved as an interim order on this case.", "يُحفظ المنطوق كأمر مؤقت على هذه القضية.")
                : kind === "serve"
                  ? t("Tick how it went out. The channels are written on the case log.", "حدّد وسيلة التبليغ. تُكتب الوسائل في سجل القضية.")
      : kind === "appoint"
        ? t("The arbitrator is seated on the case, with the next free sittings.", "يُثبَّت المحكم على القضية مع أقرب الجلسات المتاحة.")
        : kind === "disclose"
          ? t("Upload the Section 12 disclosure. A file is optional, and what you write is saved on the case.", "ارفع إفصاح المادة 12. الملف اختياري، وما تكتبه يُحفظ على القضية.")
        : kind === "letter"
          ? t("The letter is saved on the case, word for word.", "يُحفظ الكتاب على القضية كما هو.")
          : t("What you write here is the case log for this step.", "ما تكتبه هنا هو سجل القضية لهذه الخطوة.");

  return (
    <>
    <Modal
      title={step}
      subtitle={file.caseNumber}
      onClose={onClose}
      size={kind === "review" ? "xl" : "lg"}
      className="sa-dialog"
      bar
      footer={
        <>
          <button type="button" className="dk-btn" onClick={onClose}>{t("Cancel", "إلغاء")}</button>
          <span style={{ flex: 1 }} />
          <button
            type="button"
            className="dk-btn solid"
            disabled={blocked}
            onClick={() =>
              askConfirm({
                title: t("Confirm this step?", "تأكيد هذه الخطوة؟"),
                body: log || t("This is saved on the case and the workflow moves on.", "يُحفظ هذا على القضية وينتقل مسار العمل."),
                yes: t("Confirm", "تأكيد"),
                run: () => void confirm(),
              })
            }
          >
            <Check size={14} /> {kind === "hearing" && outcome === "adjourned" ? t("Save adjournment", "احفظ التأجيل") : stepButton(kind, t)}
          </button>
        </>
      }
    >
      <div className="sa-body">
        <p className="sa-lead">{lead}</p>
        {kind === "upload" || kind === "disclose" ? (
          <label className="sa-drop" data-on={picked.length ? "true" : "false"}>
            <UploadCloud size={18} />
            <b>{picked.length ? picked.map((item) => item.name).join(", ") : t("Choose one or more files", "اختر ملفاً أو أكثر")}</b>
            <input type="file" multiple accept="application/pdf,image/*,.doc,.docx,.xls,.xlsx" hidden onChange={(event) => { setPicked(event.target.files ? Array.from(event.target.files) : []); event.target.value = ""; }} />
          </label>
        ) : null}
        {kind === "review" ? (
          <div className="sa-view">
            {latest ? <StepPreview upload={latest} /> : (
              <article className="sa-paper">
                <header><FileText size={16} /> <b>{file.caseNumber}</b><span>{t("Case file", "ملف القضية")}</span></header>
                <h3>{file.customer}</h3>
                <p>{t("Loan", "القرض")} {file.loanNumber}</p>
                <p>{file.lender} · {t("Claim", "المطالبة")} {money(file.claim)}</p>
                <p className="sa-quiet">{t("No file has been uploaded yet. The case sheet is shown instead.", "لم يُرفع ملف بعد. تُعرض ورقة القضية بدلاً منه.")}</p>
              </article>
            )}
          </div>
        ) : null}
        {kind === "review" ? (
          <div className="sa-picks">
            <button type="button" data-on={choice === "yes"} onClick={() => setChoice("yes")}>{t("Approve", "اعتماد")}</button>
            <button type="button" data-on={choice === "no"} onClick={() => setChoice("no")}>{t("Return", "إعادة")}</button>
          </div>
        ) : null}
        {kind === "decide" ? (
          <div className="sa-picks">
            {outs.map((edge) => {
              const word = choiceWord(edge.name);
              const label = word.word === "yes" ? t("Yes", "نعم") : word.word === "no" ? t("No", "لا") : edge.name || t("Continue", "متابعة");
              return (
                <button key={edge.id} type="button" data-choice={word.word} data-on={edgeId === edge.id} onClick={() => setEdgeId(edge.id)}>
                  {word.word === "yes" ? <Check size={14} /> : word.word === "no" ? <X size={14} /> : null}
                  <b>{label}</b>
                  {word.detail ? <small>{word.detail}</small> : null}
                </button>
              );
            })}
          </div>
        ) : null}
        {kind === "hearing" ? (
          <>
            <div className="sa-join"><Video size={16} /> <JoinMenu locale={locale} caseId={file.id} code={hearingCode(node.name)} /></div>
            <div className="sa-picks">
              <button type="button" data-on={outcome === "appeared"} onClick={() => setOutcome("appeared")}>{t("Appeared", "حضر")}</button>
              <button type="button" data-on={outcome === "absent"} onClick={() => setOutcome("absent")}>{t("No appearance", "لم يحضر")}</button>
              <button type="button" data-on={outcome === "adjourned"} onClick={() => setOutcome("adjourned")}>{t("Adjourn", "تأجيل")}</button>
            </div>
          </>
        ) : null}
        {kind === "serve" ? (
          <div className="sa-picks">
            {CHANNELS.map((item) => (
              <button key={item} type="button" data-on={channels.includes(item)} onClick={() => setChannels((list) => (list.includes(item) ? list.filter((one) => one !== item) : [...list, item]))}>
                {item}
              </button>
            ))}
          </div>
        ) : null}
        {kind === "appoint" ? (
          <label className="sa-field">
            <span>{t("Arbitrator", "المحكم")}</span>
            <select value={arbitrator} onChange={(event) => setArbitrator(event.target.value)}>
              {arbitrators.map((user) => <option key={user.id} value={user.name}>{user.name}</option>)}
            </select>
          </label>
        ) : null}
        {kind === "interim" || kind === "award" ? (
          <p className="sa-kicker"><Scale size={14} /> {kind === "award" ? t("Operative part of the award", "منطوق الحكم") : t("Operative part of the order", "منطوق الأمر")}</p>
        ) : null}
        {kind === "wait" ? null : (
          <label className="sa-field">
            <span>{kind === "review" && choice === "no" ? t("What is missing", "ما الناقص") : kind === "hearing" ? t("Minutes", "المحضر") : t("Note on the case", "ملاحظة على القضية")}</span>
            <textarea rows={kind === "interim" || kind === "award" || kind === "disclose" ? 5 : 3} value={note} onChange={(event) => setNote(event.target.value)} />
          </label>
        )}
        {kind === "wait" ? <p className="sa-lead">{note}</p> : null}
        {error ? <p className="sa-error">{error}</p> : null}
        {log ? <p className="sa-log"><span>{t("Case log", "سجل القضية")}</span>{log}</p> : null}
      </div>
    </Modal>
    {dialog}
    </>
  );
}
