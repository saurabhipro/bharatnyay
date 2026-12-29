"use client";

import { SULHE, WORDS, at } from "@/lib/site";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CircleCheck, Download, ExternalLink, FileSpreadsheet, FileText, FileUp, Mail, Truck, UploadCloud, X } from "lucide-react";
import { THEME_META, useRegistry, type DocRequest, type Prefs } from "@/components/admin/store";
import { FONTS } from "@/lib/themes";
import { useT } from "@/components/admin/i18n";
import type { CaseFile, ImportRow, StageConfig } from "@/data/registry";
import type { Template } from "@/data/masters";
import { buildDocument } from "@/lib/documents";
import { documentNo } from "@/lib/docno";

export function Modal({
  title,
  subtitle,
  onClose,
  children,
  footer,
  size = "md",
  bar = false,
  className,
  actions,
  onEscape,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: "md" | "lg" | "xl";
  /** Paint the title bar in the active theme color. */
  bar?: boolean;
  className?: string;
  actions?: ReactNode;
  /** Escape key. Defaults to closing the dialog. */
  onEscape?: () => void;
}) {
  const t = useT();
  useEffect(() => {
    const leave = onEscape ?? onClose;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") leave();
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose, onEscape]);

  const dialog = (
    <div className="mk-scrim" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className={`mk-dialog mk-${size}${className ? ` ${className}` : ""}`} role="dialog" aria-modal="true" aria-label={title}>
        <header className={bar ? "mk-head mk-head-bar" : "mk-head"}>
          <div>
            <h2>{title}</h2>
            {subtitle ? <p>{subtitle}</p> : null}
          </div>
          <div className="mk-head-tools">
            {actions}
            <button type="button" className="mk-x" onClick={onClose} aria-label={t("Close", "إغلاق")}>
              <X size={16} />
            </button>
          </div>
        </header>
        <div className="mk-body">{children}</div>
        {footer ? <footer className="mk-foot">{footer}</footer> : null}
      </div>
    </div>
  );
  const host = typeof document === "undefined" ? null : document.querySelector(".dk");
  if (!host) return dialog;
  return createPortal(dialog, host);
}

/** Asks before a case moves along the workflow. */
export function useFlowConfirm() {
  const t = useT();
  const [ask, setAsk] = useState<null | { title: string; body: string; yes: string; run: () => void }>(null);
  function askConfirm(input: { title: string; body: string; yes?: string; run: () => void }) {
    setAsk({ yes: t("Confirm", "تأكيد"), ...input });
  }
  const dialog = ask ? (
    <Modal
      title={ask.title}
      onClose={() => setAsk(null)}
      bar
      footer={
        <>
          <button type="button" className="dk-btn" onClick={() => setAsk(null)}>
            {t("Cancel", "إلغاء")}
          </button>
          <span style={{ flex: 1 }} />
          <button
            type="button"
            className="dk-btn solid"
            onClick={() => {
              const run = ask.run;
              setAsk(null);
              run();
            }}
          >
            {ask.yes}
          </button>
        </>
      }
    >
      <p style={{ margin: "0.2rem 0 0.4rem" }}>{ask.body}</p>
    </Modal>
  ) : null;
  return { askConfirm, dialog };
}

export function Toast() {
  const { toast } = useRegistry();
  if (!toast) return null;
  return (
    <div className="mk-toast" role="status">
      <CircleCheck size={16} />
      <span>{toast}</span>
    </div>
  );
}

const ALIASES: Record<keyof ImportRow, string[]> = {
  loanNumber: ["loan_number", "loan_no", "loan", "facility", "facility_no", "facility_number", "account"],
  customer: ["customer", "customer_name", "borrower", "name", "respondent"],
  location: ["location", "area", "city"],
  emirate: ["emirate", "state"],
  branch: ["branch"],
  product: ["product"],
  financed: ["financed", "financed_amount", "loan_amount", "sanctioned"],
  pos: ["pos", "current_pos", "outstanding", "balance"],
  lender: ["lender", "claimant", "bank"],
  language: ["language"],
  email: ["email", "email_id"],
  phone: ["phone", "mobile", "contact"],
};

function key(value: unknown) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

function toNumber(value: unknown) {
  const number = Number(String(value ?? "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(number) ? number : 0;
}

function parseCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += char;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((line) => line.some((value) => value.trim()));
}

function toRows(table: unknown[][]): { rows: ImportRow[]; skipped: number; columns: string[] } {
  const [head = [], ...body] = table;
  const columns = head.map(key);
  const index = Object.fromEntries(
    (Object.keys(ALIASES) as (keyof ImportRow)[]).map((field) => [field, columns.findIndex((column) => ALIASES[field].includes(column))]),
  ) as Record<keyof ImportRow, number>;
  const read = (line: unknown[], field: keyof ImportRow) => (index[field] >= 0 ? String(line[index[field]] ?? "").trim() : "");
  let skipped = 0;
  const rows: ImportRow[] = [];
  for (const line of body) {
    const loanNumber = read(line, "loanNumber");
    const customer = read(line, "customer");
    if (!loanNumber || !customer) {
      skipped += 1;
      continue;
    }
    rows.push({
      loanNumber,
      customer,
      location: read(line, "location"),
      emirate: read(line, "emirate"),
      branch: read(line, "branch"),
      product: read(line, "product"),
      financed: toNumber(read(line, "financed")),
      pos: toNumber(read(line, "pos")),
      lender: read(line, "lender"),
      language: read(line, "language"),
      email: read(line, "email"),
      phone: read(line, "phone"),
    });
  }
  return { rows, skipped, columns: head.map((value) => String(value ?? "")) };
}

const SAMPLE_CSV = `loan_number,customer,location,state,branch,product,financed,pos,lender,email,phone
60010001,Rakesh Sharma,Saket,Delhi,Saket,Personal loan,72000,64000,Demo Finance Ltd,rakesh@example.in,+91 98100 00101
60010002,Sunita Rao,Andheri,Maharashtra,Andheri,Two-wheeler loan,98000,81500,Demo Finance Ltd,sunita@example.in,+91 98100 00102
60010003,Arjun Nair,Koramangala,Karnataka,Koramangala,MSME loan,260000,231000,Demo Finance Ltd,arjun@example.in,+91 98100 00103
`;

function downloadText(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

export function ImportDialog() {
  const registry = useRegistry();
  const t = useT();
  const [mode, setMode] = useState<"cases" | "pod">("cases");
  const [fileName, setFileName] = useState("");
  const [parsed, setParsed] = useState<{ rows: ImportRow[]; skipped: number; columns: string[] } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);

  async function load(file: File) {
    setError("");
    setParsed(null);
    setFileName(file.name);
    setBusy(true);
    try {
      let table: unknown[][];
      if (/\.csv$/i.test(file.name)) {
        table = parseCsv(await file.text());
      } else {
        const { readSheet } = await import("read-excel-file/browser");
        table = (await readSheet(file)) as unknown[][];
      }
      const result = toRows(table);
      if (!result.rows.length) setError(t("No usable rows. The sheet needs a loan number and a customer column.", "لا توجد صفوف صالحة. يحتاج الملف إلى عمود رقم التمويل وعمود العميل."));
      setParsed(result);
    } catch {
      setError(t("That file could not be read. Use .xlsx or .csv.", "تعذّرت قراءة الملف. استخدم ‎.xlsx أو ‎.csv."));
    } finally {
      setBusy(false);
    }
  }

  function commit() {
    if (!parsed?.rows.length) return;
    if (mode === "cases") registry.importCases(parsed.rows);
    else registry.importPod(parsed.rows.map((row) => row.loanNumber));
    registry.closeImport();
  }

  const loanOnly = mode === "pod";

  return (
    <Modal
      title={t("Import Excel", "استيراد Excel")}
      subtitle={t("Choose what you are uploading, attach the sheet, then import.", "اختر نوع الرفع، أرفق الملف، ثم استورد.")}
      onClose={registry.closeImport}
      size="lg"
      footer={
        <>
          <button type="button" className="dk-btn" onClick={() => downloadText("sulh-import-template.csv", SAMPLE_CSV)}>
            <Download size={14} /> {t("Download template", "تنزيل النموذج")}
          </button>
          <span style={{ flex: 1 }} />
          <button type="button" className="dk-btn" onClick={registry.closeImport}>
            {t("Cancel", "إلغاء")}
          </button>
          <button type="button" className="dk-btn solid" disabled={!parsed?.rows.length} onClick={commit}>
            <FileUp size={14} /> {t("Import", "استيراد")} {parsed?.rows.length ? `${parsed.rows.length} ${t("rows", "صفوف")}` : t("now", "الآن")}
          </button>
        </>
      }
    >
      <ol className="im-steps">
        <li>
          <span>1</span>
          <div>
            <b>{t("Import type", "نوع الاستيراد")}</b>
            <div className="im-choice">
              <label data-on={mode === "cases"}>
                <input type="radio" name="mode" checked={mode === "cases"} onChange={() => setMode("cases")} />
                <FileSpreadsheet size={18} className="im-choice-icon" />
                <span>
                  <b>{t("Portfolio cases", "قضايا المحفظة")}</b>
                  <small>{t("Creates new cases at Start and skips loan numbers already on file.", "ينشئ قضايا جديدة في مرحلة البداية ويتجاوز أرقام التمويل الموجودة.")}</small>
                </span>
              </label>
              <label data-on={mode === "pod"}>
                <input type="radio" name="mode" checked={mode === "pod"} onChange={() => setMode("pod")} />
                <Truck size={18} className="im-choice-icon" />
                <span>
                  <b>{t("Delivery status", "حالة التسليم")}</b>
                  <small>{t("Confirms pending proof of delivery for listed loan numbers and raises postal charges.", "يؤكد إثبات التسليم المعلّق لأرقام التمويل المدرجة ويحتسب رسوم البريد.")}</small>
                </span>
              </label>
            </div>
          </div>
        </li>
        <li>
          <span>2</span>
          <div>
            <b>{t("Spreadsheet (.xlsx or .csv)", "جدول بيانات (‎.xlsx أو ‎.csv)")}</b>
            <label
              className="im-drop"
              data-drag={dragging}
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => {
                event.preventDefault();
                setDragging(false);
                const file = event.dataTransfer.files[0];
                if (file) void load(file);
              }}
            >
              <input
                type="file"
                accept=".xlsx,.csv"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void load(file);
                }}
              />
              <UploadCloud size={26} className="im-drop-icon" />
              <strong>{busy ? t("Reading…", "جارٍ القراءة…") : fileName || t("Drop a file here or browse", "أفلت الملف هنا أو تصفّح")}</strong>
              <small>
                {loanOnly
                  ? t("Needs a loan_number column.", "يحتاج إلى عمود loan_number.")
                  : t("Needs loan_number and customer. Optional: state, branch, product, financed, pos, lender, email, phone.", "يحتاج إلى loan_number وcustomer. اختياري: state وbranch وproduct وfinanced وpos وlender وemail وphone.")}
              </small>
            </label>
            <button
              type="button"
              className="im-link"
              onClick={() => {
                setFileName("sample-batch.csv");
                setError("");
                setParsed(toRows(parseCsv(SAMPLE_CSV)));
              }}
            >
              {t("Use the sample batch instead", "استخدم الدفعة التجريبية بدلاً من ذلك")}
            </button>
          </div>
        </li>
      </ol>

      {error ? <p className="im-error">{error}</p> : null}

      {parsed?.rows.length ? (
        <div className="im-preview">
          <div className="im-preview-head">
            <b>{t("Preview", "معاينة")}</b>
            <span>
              {parsed.rows.length} {t("ready", "جاهزة")}
              {parsed.skipped ? ` · ${parsed.skipped} ${t("skipped (missing loan number or customer)", "تم تجاوزها (رقم تمويل أو عميل مفقود)")}` : ""}
            </span>
          </div>
          <div className="dk-table-wrap">
            <table className="dk-table">
              <thead>
                <tr>
                  <th>{t("Loan number", "رقم التمويل")}</th>
                  <th>{t("Customer", "العميل")}</th>
                  <th>{t("State", "الولاية")}</th>
                  <th>{t("Product", "المنتج")}</th>
                  <th>{t("Balance", "الرصيد")}</th>
                  <th>{t(...WORDS.client)}</th>
                </tr>
              </thead>
              <tbody>
                {parsed.rows.slice(0, 5).map((row) => (
                  <tr key={row.loanNumber}>
                    <td>{row.loanNumber}</td>
                    <td>{row.customer}</td>
                    <td>{row.emirate || "—"}</td>
                    <td>{row.product || "—"}</td>
                    <td>{row.pos ? row.pos.toLocaleString("en-AE") : "—"}</td>
                    <td>{row.lender || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

/** PDF standard fonts cannot shape Arabic or carry Ṣ/ḥ, so non-Latin names are drawn by the browser and embedded as an image. */
async function renderWordmark(name: string): Promise<string | undefined> {
  if (/^[\x20-\x7E\u00A0-\u00FF]*$/.test(name)) return undefined;
  const family = getComputedStyle(document.body).fontFamily;
  const font = `700 96px ${family}`;
  await document.fonts.load(font, name).catch(() => undefined);
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return undefined;
  context.font = font;
  const width = Math.ceil(context.measureText(name).width) + 12;
  canvas.width = width;
  canvas.height = 136;
  context.font = font;
  context.direction = "ltr";
  context.textBaseline = "middle";
  context.fillStyle = "#ffffff";
  context.fillText(name, 6, 70);
  return canvas.toDataURL("image/png");
}

type PdfSource = { prefs: Prefs; flow: StageConfig[]; templates: Template[]; cases?: CaseFile[] };

export function templateFor(source: PdfSource, request: DocRequest) {
  const stageTemplate = request.code ? source.flow.find((stage) => stage.code === request.code)?.template : "";
  return (
    source.templates.find((item) => item.id === stageTemplate && item.active) ?? source.templates.find((item) => item.kind === request.kind && item.active)
  );
}

export async function brandedPdf(source: PdfSource, file: CaseFile, request: DocRequest) {
  const { prefs } = source;
  const theme = THEME_META[prefs.theme] ?? THEME_META.navy;
  const wordmark = await renderWordmark(prefs.orgName);
  const locale = typeof window !== "undefined" && window.location.pathname.startsWith(at("/ar")) ? "ar" : "en";
  const appointUrl = !SULHE && typeof window !== "undefined" ? `${window.location.origin}/${locale}/appoint/${file.id}` : "";
  const issued =
    request.kind === "interim"
      ? file.interim.find((line) => line.title === request.title && line.body)?.body || [...file.interim].reverse().find((line) => line.body)?.body
      : request.kind === "award"
        ? file.awards.find((line) => line.body)?.body
        : "";
  return buildDocument({
    file,
    kind: request.kind,
    code: request.code,
    template: templateFor(source, request),
    flow: source.flow,
    brand: { orgName: prefs.orgName, logo: prefs.logo, wordmark, bar: theme.bar, accent: theme.accent, light: theme.light, serif: FONTS[prefs.fonts.ui]?.serif },
    cases: source.cases,
    appointUrl,
    text: issued,
  });
}

export function pdfName(file: CaseFile, request: DocRequest, cases?: CaseFile[]) {
  const kind = request.kind === "notice" || request.kind === "hearing" || request.kind === "award" ? request.kind : null;
  const no = kind && cases ? documentNo(cases, file.id, kind, request.code ?? "award") : "";
  return `${no || file.caseNumber.replaceAll("/", "-")}-${request.title.replace(/\s+/g, "-")}.pdf`;
}

export function usePdf(request: DocRequest | null) {
  const registry = useRegistry();
  const file = registry.cases.find((item) => item.id === request?.caseId);
  const [result, setResult] = useState<{ key: string; url: string; failed: boolean }>({ key: "", url: "", failed: false });
  const { prefs, flow, templates, cases } = registry;
  const template = useMemo(() => (request ? templateFor({ prefs, flow, templates }, request) : undefined), [request, prefs, flow, templates]);
  const key = request ? JSON.stringify(request) : "";

  useEffect(() => {
    if (!request || !file) return;
    let alive = true;
    let objectUrl = "";
    brandedPdf({ prefs, flow, templates, cases }, file, request)
      .then((bytes) => {
        if (!alive) return;
        objectUrl = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
        setResult({ key, url: objectUrl, failed: false });
      })
      .catch(() => alive && setResult({ key, url: "", failed: true }));
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [key, request, file, prefs, flow, templates, cases]);

  const current = result.key === key ? result : { url: "", failed: false };
  return { file, template, url: current.url, failed: current.failed, name: request && file ? pdfName(file, request, cases) : "document.pdf" };
}

export function DocumentViewer() {
  const registry = useRegistry();
  const t = useT();
  const request = registry.doc;
  const { file, template, url, failed, name } = usePdf(request);

  if (!request || !file) return null;

  return (
    <Modal
      title={request.title}
      subtitle={`${file.caseNumber} · ${file.customer} · ${template ? template.name : t("No active template", "لا يوجد قالب نشط")}`}
      onClose={registry.closeDoc}
      size="xl"
      footer={
        <>
          <FileText size={15} className="im-muted" />
          <span className="im-muted">{template ? `${t("Channels", "القنوات")}: ${template.channels.join(", ")}` : t("Add a template under Masters to change the wording.", "أضف قالباً في البيانات الأساسية لتغيير الصياغة.")}</span>
          <span style={{ flex: 1 }} />
          {registry.can("mail") ? (
            <button
              type="button"
              className="dk-btn"
              onClick={() => {
                registry.closeDoc();
                registry.openCompose({
                  to: file.email,
                  subject: `${request.title} | Case ${file.caseNumber}`,
                  caseId: file.id,
                  docs: [request],
                  body: `Dear ${file.customer},\n\nPlease find attached the ${request.title.toLowerCase()} in case ${file.caseNumber}.\n\nRegards,\n${registry.viewer?.name ?? ""}\n${registry.mailConfig.smtp.fromName}`,
                });
              }}
            >
              <Mail size={14} /> {t("Send by email", "إرسال بالبريد")}
            </button>
          ) : null}
          {url ? (
            <>
              <a className="dk-btn" href={url} target="_blank" rel="noreferrer">
                <ExternalLink size={14} /> {t("Open in new tab", "فتح في تبويب جديد")}
              </a>
              <a className="dk-btn solid" href={url} download={name}>
                <Download size={14} /> {t("Download PDF", "تنزيل PDF")}
              </a>
            </>
          ) : null}
        </>
      }
    >
      <div className="pv-frame">
        {failed ? <p className="im-error">{t("The document could not be generated.", "تعذّر إنشاء المستند.")}</p> : null}
        {!failed && !url ? <p className="im-muted">{t("Preparing document…", "جارٍ تجهيز المستند…")}</p> : null}
        {url ? <iframe title={request.title} src={`${url}#view=FitH&toolbar=1`} /> : null}
      </div>
    </Modal>
  );
}
