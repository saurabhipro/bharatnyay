import { SULHE } from "@/lib/site";
import { flowFor, MILESTONES, type MilestoneCode } from "@/data/registry";
import { flowStages, laneTitle, plainName, stageLabel, stepPhase, type BpmnDiagram, type BpmnNode } from "@/lib/bpmn";

/** How a stage is served. A bank sheet can use any mix. */
export const SERVICE_MODES = [
  { id: "post", en: "Post", ar: "بريد" },
  { id: "email", en: "Email", ar: "بريد إلكتروني" },
  { id: "whatsapp", en: "WhatsApp", ar: "واتساب" },
  { id: "message", en: "Message", ar: "رسالة" },
  { id: "call", en: "Call", ar: "اتصال" },
  { id: "online", en: "Online", ar: "إلكتروني" },
  { id: "physical", en: "Physical", ar: "ورقي" },
] as const;

export type ServiceMode = (typeof SERVICE_MODES)[number]["id"];

export type ProcessStep = {
  id: string;
  /** One word shown on the case timeline, such as Hearing or LRN. */
  short: string;
  /** Full stage wording. */
  name: string;
  /** Who carries this stage, taken from the BPMN lane. */
  role?: string;
  /** Journey phase, such as filing or hearing. Shared by the dashboard and the case bar. */
  category?: string;
  /** Days allowed for this stage. The window on the sheet is the running total of these. */
  days: number;
  modes: ServiceMode[];
  note: string;
};

export type ProcessTrack = "ODR" | "HDR";

export type ProcessProfile = {
  id: string;
  bank: string;
  track: ProcessTrack;
  builtin: boolean;
  summary: string;
  /** Small institution mark, stored as a resized image. */
  logo?: string;
  /** Bank this sheet belongs to. Empty on the shared sample process. */
  tenantId?: string;
  steps: ProcessStep[];
};

const ODR_MARK: Record<MilestoneCode, string> = {
  commencement: "Start",
  notice_1: "Notice",
  notice_2: "Notice",
  notice_3: "Notice",
  hearing_1: "Hearing",
  hearing_2: "Hearing",
  hearing_3: "Hearing",
  award: "Award",
};

const ODR_MODES: Record<MilestoneCode, ServiceMode[]> = {
  commencement: ["email"],
  notice_1: ["post"],
  notice_2: ["post", "email"],
  notice_3: ["post", "email"],
  hearing_1: ["online"],
  hearing_2: ["online"],
  hearing_3: ["online"],
  award: ["post", "email"],
};

function odrProcess(): ProcessProfile {
  return {
    id: "odr",
    bank: "Current",
    track: "ODR",
    builtin: true,
    summary: "The process the open cases follow: start, three notices, three hearings, then the award.",
    steps: flowFor("uae").map((stage) => ({
      id: stage.code,
      short: ODR_MARK[stage.code],
      name: stage.name,
      days: stage.slaDays,
      modes: ODR_MODES[stage.code],
      note: "",
    })),
  };
}

const HDB: ProcessProfile = {
  id: "hdfc",
  bank: "HDB",
  track: "HDR",
  builtin: true,
  summary: "HDR arbitration through the institution, from the HDB process note. 80 days.",
  steps: [
    {
      id: "hdfc-1",
      short: "Venue",
      name: "Change of venue, confer appointment on the institution, and choose the arbitrator",
      days: 21,
      modes: ["post", "email", "whatsapp", "message", "call"],
      note: "Days 1–21. 15 days in the notice, 3 days to serve by post, 3 days to make each notice link and serve the other modes.",
    },
    {
      id: "hdfc-2",
      short: "Letter",
      name: "Letter for initiation and commencement",
      days: 5,
      modes: ["email", "whatsapp", "message", "call"],
      note: "Days 21–26. Make each notice link and serve it.",
    },
    {
      id: "hdfc-3",
      short: "Appointment",
      name: "Institution letter appointing the arbitrator",
      days: 5,
      modes: ["email", "whatsapp", "message", "call"],
      note: "Days 26–31. Make each notice link and serve it.",
    },
    {
      id: "hdfc-4",
      short: "Disclosure",
      name: "Disclosure, statement of claim, Section 17 application, and first hearing notice with video link",
      days: 7,
      modes: ["post", "email", "whatsapp", "message", "call"],
      note: "Days 31–38. Seven-day date.",
    },
    {
      id: "hdfc-5",
      short: "Hearing",
      name: "Ex-parte Section 17 order, first hearing, and second hearing notice with video link",
      days: 8,
      modes: ["post", "email", "whatsapp", "message", "call"],
      note: "Days 38–46.",
    },
    {
      id: "hdfc-6",
      short: "Second",
      name: "Second hearing with video link",
      days: 20,
      modes: ["email", "whatsapp", "message", "call"],
      note: "Days 46–66. Twenty-day date.",
    },
    {
      id: "hdfc-7",
      short: "Adjourn",
      name: "Ex-parte order adjourned for ex-parte evidence",
      days: 2,
      modes: ["email", "whatsapp", "message", "call"],
      note: "Days 66–68.",
    },
    {
      id: "hdfc-8",
      short: "Evidence",
      name: "Ex-parte evidence filed and reserved for award",
      days: 5,
      modes: ["email", "whatsapp", "message", "call"],
      note: "Days 68–73.",
    },
    {
      id: "hdfc-9",
      short: "Award",
      name: "Award passed and dispatch",
      days: 7,
      modes: ["post", "email", "whatsapp", "message", "call"],
      note: "Days 73–80. Make each award link and serve it.",
    },
  ],
};

const IDFC: ProcessProfile = {
  id: "idfc",
  bank: "IDFC",
  track: "HDR",
  builtin: true,
  summary: "IDFC First Bank batch, for a proceeding where the respondent does not appear.",
  steps: [
    {
      id: "idfc-1",
      short: "Intimation",
      name: "Intimation letter on the bank letterhead (addendum)",
      days: 5,
      modes: ["online", "physical"],
      note: "Within 5 days of receiving the case, the Excel and the files. Sheet date 25 Feb 2026 (T-1).",
    },
    {
      id: "idfc-2",
      short: "LRN",
      name: "LRN on the bank letterhead",
      days: 15,
      modes: ["online", "physical"],
      note: "15 days after the addendum. Sheet date 11 Mar 2026 (T-15).",
    },
    {
      id: "idfc-3",
      short: "Notice",
      name: "Intimation notice with the arbitrator's list",
      days: 7,
      modes: ["online", "physical"],
      note: "7th day from the LRN. Sheet date 18 Mar 2026 (T-21).",
    },
    {
      id: "idfc-4",
      short: "Appointment",
      name: "Appointment from the marketplace, and direction letter / consent",
      days: 30,
      modes: ["online", "physical"],
      note: "Within 30 days of the intimation notice. Appointment on the institution letterhead (online). Direction, undertaking and consent (online and physical). Sheet date 18 Apr 2026 (T-51).",
    },
    {
      id: "idfc-5",
      short: "Claim",
      name: "Filing of statement of claim and interim application",
      days: 5,
      modes: ["online", "physical"],
      note: "Within 5 days of the consent letter and the appointment. Sheet date 23 Apr 2026 (T-56).",
    },
    {
      id: "idfc-6",
      short: "Hearing",
      name: "First hearing: daily order and next hearing notice",
      days: 7,
      modes: ["online", "physical"],
      note: "Within 7 days of the statement of claim. Daily order online. Next hearing notice online and physical. Sheet date 30 Apr 2026 (T-63).",
    },
    {
      id: "idfc-7",
      short: "Freeze",
      name: "Interim order: bank freeze, and second hearing notice",
      days: 4,
      modes: ["online", "physical"],
      note: "Within 4 days of the first hearing. Sheet date 4 May 2026 (T-67).",
    },
    {
      id: "idfc-8",
      short: "Second",
      name: "Second hearing: daily order and reminder for the third hearing",
      days: 15,
      modes: ["online", "physical"],
      note: "Within 15 days of the first hearing. Daily order online. Reminder notice online and physical. Sheet date 19 May 2026 (T-83).",
    },
    {
      id: "idfc-9",
      short: "Final",
      name: "Third and final hearing: daily order",
      days: 15,
      modes: ["online"],
      note: "Within 15 days of the second hearing. Sheet date 4 Jun 2026 (T-99).",
    },
    {
      id: "idfc-10",
      short: "Exparte",
      name: "Ex-parte notice",
      days: 7,
      modes: ["online", "physical"],
      note: "Within 7 days. Sheet date 11 Jun 2026 (T-106).",
    },
    {
      id: "idfc-11",
      short: "Award",
      name: "Final award",
      days: 10,
      modes: ["online", "physical"],
      note: "Within 5–10 days of the third hearing. Certified copy to the borrower, original or scan to the claimant. Sheet date 21 Jun 2026 (T-116).",
    },
  ],
};

export const SEED_PROCESSES: ProcessProfile[] = SULHE ? [odrProcess()] : [odrProcess(), HDB, IDFC];

/** Saved desks still say HDFC. The institution name is HDB; the process id stays so case stages keep matching. */
export function withInstitutionNames(processes: ProcessProfile[]): ProcessProfile[] {
  return processes.map((process) =>
    process.id === "hdfc" && process.bank === "HDFC"
      ? { ...process, bank: "HDB", summary: process.summary.replaceAll("HDFC", "HDB") }
      : process,
  );
}

function modesFor(node: BpmnNode): ServiceMode[] {
  if (node.kind === "timer") return [];
  const text = node.name.toLowerCase();
  const modes: ServiceMode[] = [];
  if (/\bpost\b|postal/.test(text)) modes.push("post");
  if (/email/.test(text)) modes.push("email");
  if (/whatsapp/.test(text)) modes.push("whatsapp");
  if (/\bsms\b|\bmessage\b/.test(text)) modes.push("message");
  if (/\bcall\b/.test(text)) modes.push("call");
  if (/hearing|\bvc\b|video/.test(text)) modes.push("online");
  return modes.length ? modes : ["email"];
}

function transitionNote(diagram: BpmnDiagram, nodeId: string) {
  return diagram.edges
    .filter((edge) => edge.kind === "sequence" && edge.source === nodeId)
    .map((edge) => {
      const target = diagram.nodes.find((item) => item.id === edge.target);
      const next = plainName(target?.name || edge.target);
      return edge.name ? `${edge.name} → ${next}` : `→ ${next}`;
    })
    .join("; ");
}

/** HDR sheet rows taken from the BPMN, in the same left-to-right order as the diagram. */
export function stepsFromDiagram(diagram: BpmnDiagram, processId: string): ProcessStep[] {
  let last = "filing";
  return flowStages(diagram).map((node) => {
    const name = plainName(node.name);
    const phase = stepPhase(node.name) ?? stepPhase(name);
    const category = phase?.id ?? last;
    if (phase) last = phase.id;
    return {
      id: `${processId}-${node.id}`,
      short: stageLabel(node.name),
      name,
      role: laneTitle(node.lane, node.role),
      category,
      days: node.waitDays && node.waitDays > 0 ? node.waitDays : 1,
      modes: modesFor(node),
      note: transitionNote(diagram, node.id),
    };
  });
}

type PlacedCase = { stageId?: string; flowNodeId?: string };

/** Point saved cases at the BPMN step ids. A case already on a live node keeps that node. */
export function retargetProcessCases<T extends PlacedCase>(cases: T[], before: ProcessProfile[], after: ProcessProfile[]): T[] | null {
  let changed = false;
  const next = cases.map((file) => {
    const process = after.find((item) => item.builtin && item.track === "HDR" && file.stageId?.startsWith(`${item.id}-`));
    if (!process) return file;
    const steps = process.steps;
    const nodeOf = (stageId: string) => (stageId.startsWith(`${process.id}-`) ? stageId.slice(process.id.length + 1) : "");
    if (steps.some((step) => step.id === file.stageId)) {
      const node = nodeOf(file.stageId ?? "");
      if (!file.flowNodeId) {
        changed = true;
        return { ...file, flowNodeId: node };
      }
      return file;
    }
    if (file.flowNodeId && steps.some((step) => step.id === `${process.id}-${file.flowNodeId}`)) {
      changed = true;
      return { ...file, stageId: `${process.id}-${file.flowNodeId}` };
    }
    const old = before.find((item) => item.id === process.id);
    const oldIndex = old?.steps.findIndex((step) => step.id === file.stageId) ?? -1;
    if (oldIndex < 0 || !steps.length) return file;
    const at = Math.round((oldIndex / Math.max((old?.steps.length ?? 1) - 1, 1)) * (steps.length - 1));
    const step = steps[Math.min(steps.length - 1, Math.max(0, at))];
    changed = true;
    return { ...file, stageId: step.id, flowNodeId: nodeOf(step.id) };
  });
  return changed ? next : null;
}

/** Replace built-in HDR sheets with the BPMN stages. Returns null when they already match. */
export function alignHdrProcesses(processes: ProcessProfile[], diagram: BpmnDiagram): ProcessProfile[] | null {
  let changed = false;
  const next = processes.map((process) => {
    if (process.track !== "HDR" || !process.builtin) return process;
    const steps = stepsFromDiagram(diagram, process.id);
    const same =
      steps.length === process.steps.length &&
      steps.every((step, index) => {
        const current = process.steps[index];
        return (
          step.id === current?.id &&
          step.name === current?.name &&
          step.short === current?.short &&
          step.role === current?.role &&
          step.category === current?.category &&
          step.days === current?.days &&
          step.note === current?.note &&
          step.modes.join() === current?.modes.join()
        );
      });
    if (same) return process;
    changed = true;
    return { ...process, summary: "HDR stages taken from the BPMN diagram, in diagram order.", steps };
  });
  return changed ? next : null;
}

export function seedProcess(id: string) {
  return SEED_PROCESSES.find((item) => item.id === id);
}

export function isMilestoneStep(id: string): id is MilestoneCode {
  return (MILESTONES as readonly string[]).includes(id);
}

/** Running day window, counted from day 1 across the sheet. */
export function stepWindows(steps: ProcessStep[]) {
  let cursor = 1;
  return steps.map((step) => {
    if (step.days <= 0) return { from: cursor, to: cursor - 1 };
    const from = cursor;
    const to = cursor + step.days - 1;
    cursor = to + 1;
    return { from, to };
  });
}

/** One word for the timeline. */
export function stepShort(step: { id?: string; short?: string }, index = 0, processId?: string) {
  const saved = (step.short ?? "").trim().slice(0, 16);
  if (saved.length > 1) return saved;
  const seeded = processId
    ? SEED_PROCESSES.find((item) => item.id === processId)?.steps.find((item) => item.id === step.id)?.short
    : undefined;
  if (seeded) return seeded;
  if (saved) return saved.toUpperCase();
  return "Stage";
}

export function nextShort() {
  return "New";
}

/** Replace a missing or one-letter mark with the built-in word, such as Hearing or LRN. */
export function withShorts(processes: ProcessProfile[]): ProcessProfile[] {
  return processes.map((process) => ({
    ...process,
    steps: process.steps.map((step, index) => ({
      ...step,
      short: stepShort(step, index, process.id),
    })),
  }));
}

export function splitStep(step: ProcessStep): [ProcessStep, ProcessStep] {
  const first = Math.max(1, Math.floor(step.days / 2) || 1);
  const rest = Math.max(1, step.days - first);
  return [
    { ...step, days: step.days <= 1 ? 1 : first },
    {
      ...step,
      id: `${step.id}-b-${Date.now().toString(36)}`,
      short: stepShort(step),
      name: `${step.name} (continued)`,
      days: step.days <= 1 ? 1 : rest,
      note: "",
    },
  ];
}