import type { CaseFile, MilestoneCode, PodState } from "@/data/registry";

export type DocKind = "notice" | "hearing" | "award";

export type DocRef = {
  no: string;
  caseId: string;
  caseNumber: string;
  customer: string;
  kind: DocKind;
  code: string;
  milestone: MilestoneCode;
  title: string;
  pod: PodState;
  slip: string;
};

export type PodStatus = "delivered" | "returned" | "pending" | "invalid" | "";

export type PodUpdate = {
  documentNo: string;
  caseNumber: string;
  slip: string;
  status: PodStatus;
};

function yearOf(file: CaseFile) {
  return file.caseNumber.match(/\/(20\d{2})\//)?.[1] ?? String(new Date().getFullYear());
}

function letter(kind: DocKind) {
  if (kind === "notice") return "N";
  if (kind === "hearing") return "H";
  return "A";
}

function titleOf(code: string) {
  if (code === "award") return "Award";
  const [word, digit] = code.split("_");
  const name = word === "notice" ? "Notice" : word === "hearing" ? "Hearing" : word;
  return digit ? `${name} ${digit}` : name;
}

let cached: { cases: CaseFile[]; list: DocRef[]; byKey: Map<string, DocRef> } | null = null;

/** Stable numbers. Cases are ordered by id, so adding a later case never renumbers an earlier document. */
export function documentIndex(cases: CaseFile[]) {
  if (cached?.cases === cases) return cached;
  const ordered = [...cases].sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0) || a.id.localeCompare(b.id));
  const seq = new Map<string, number>();
  const list: DocRef[] = [];
  const byKey = new Map<string, DocRef>();
  const push = (file: CaseFile, kind: DocKind, code: string, milestone: MilestoneCode, pod: PodState, slip: string) => {
    const year = yearOf(file);
    const bucket = `${kind}:${year}`;
    const next = (seq.get(bucket) ?? 0) + 1;
    seq.set(bucket, next);
    const ref: DocRef = {
      no: `${letter(kind)}${year}${String(next).padStart(6, "0")}`,
      caseId: file.id,
      caseNumber: file.caseNumber,
      customer: file.customer,
      kind,
      code,
      milestone,
      title: titleOf(code),
      pod,
      slip,
    };
    list.push(ref);
    byKey.set(`${file.id}:${kind}:${code}`, ref);
  };
  for (const file of ordered) {
    for (const line of file.notices) push(file, "notice", line.code, line.code, line.pod, line.slip ?? "");
    for (const line of file.hearings) push(file, "hearing", line.code, line.code, line.pod, line.slip ?? "");
    const award = file.awards[0];
    if (award) push(file, "award", "award", "award", award.pod, award.slip ?? "");
  }
  cached = { cases, list, byKey };
  return cached;
}

export function documentNo(cases: CaseFile[], caseId: string, kind: DocKind, code: string) {
  return documentIndex(cases).byKey.get(`${caseId}:${kind}:${code}`)?.no ?? "";
}

function csvCell(value: string) {
  return /[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

function statusWord(pod: PodState) {
  if (pod === "done") return "delivered";
  if (pod === "returned") return "returned";
  return "pending";
}

/** Issued documents only. Status is prefilled so a row can be changed to delivered or returned. */
export function podTemplateCsv(cases: CaseFile[]) {
  const header = "document_no,case_number,kind,document,customer,courier_slip,status";
  const rows = documentIndex(cases)
    .list.filter((item) => item.pod !== "na")
    .map((item) => [item.no, item.caseNumber, item.kind, item.title, item.customer, item.slip, statusWord(item.pod)].map(csvCell).join(","));
  return [header, ...rows].join("\n");
}

const STATUS = new Map<string, PodStatus>([
  ["delivered", "delivered"],
  ["deliver", "delivered"],
  ["done", "delivered"],
  ["d", "delivered"],
  ["returned", "returned"],
  ["return", "returned"],
  ["rto", "returned"],
  ["r", "returned"],
  ["pending", "pending"],
  ["awaiting", "pending"],
  ["awaiting_pod", "pending"],
  ["in_transit", "pending"],
  ["transit", "pending"],
]);

export function parsePodSheet(table: unknown[][]): { rows: PodUpdate[]; error?: string } {
  const head = (table[0] ?? []).map((cell) => String(cell ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_"));
  const at = (...names: string[]) => head.findIndex((cell) => names.includes(cell));
  const doc = at("document_no", "document_number", "doc_no", "number");
  if (doc < 0) return { rows: [], error: "The sheet needs a document_no column. Download the template and use that." };
  const caseCol = at("case_number", "case_no", "case");
  const slip = at("courier_slip", "slip", "slip_no", "awb", "courier");
  const status = at("status", "pod", "delivery", "delivery_status");
  const rows: PodUpdate[] = [];
  for (const raw of table.slice(1)) {
    const documentNo = String(raw[doc] ?? "").trim().toUpperCase();
    if (!documentNo) continue;
    const word = status < 0 ? "" : String(raw[status] ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
    rows.push({
      documentNo,
      caseNumber: caseCol < 0 ? "" : String(raw[caseCol] ?? "").trim(),
      slip: slip < 0 ? "" : String(raw[slip] ?? "").trim(),
      status: word ? (STATUS.get(word) ?? "invalid") : "",
    });
  }
  if (!rows.length) return { rows: [], error: "No document numbers were found under document_no." };
  return { rows };
}
