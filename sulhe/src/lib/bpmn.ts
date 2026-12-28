import type { RoleCode } from "@/data/masters";

/** A sign-in role, or the automated platform lane which has no login. */
export type LaneRole = RoleCode | "platform";

export type BpmnKind = "start" | "end" | "task" | "send" | "timer" | "gateway" | "call";

export type BpmnNode = {
  id: string;
  name: string;
  kind: BpmnKind;
  lane: string;
  role: LaneRole | null;
  /** Days on a timer, from the BPMN duration. The system moves on when they pass. */
  waitDays?: number;
  x: number;
  y: number;
  w: number;
  h: number;
};

export type BpmnEdge = {
  id: string;
  name: string;
  kind: "sequence" | "message";
  source: string;
  target: string;
  points: { x: number; y: number }[];
};

export type BpmnBox = { id: string; name: string; x: number; y: number; w: number; h: number };

export type BpmnDiagram = {
  fileName: string;
  processName: string;
  lanes: (BpmnBox & { role: LaneRole | null })[];
  pools: BpmnBox[];
  nodes: BpmnNode[];
  edges: BpmnEdge[];
};

export type RoleMatch = {
  name: string;
  role: LaneRole | null;
  /** exists = already a sign-in role, system = automated lane, missing = no sign-in role for this name. */
  status: "exists" | "system" | "missing";
};

const ROLE_NAME: Record<LaneRole, string> = {
  admin: "Administrator",
  case_manager: "Case Manager",
  arbitrator: "Arbitrator",
  finance: "Finance",
  lender: "Lender",
  customer: "Customer",
  platform: "ODR Platform",
};

export function roleLabel(role: LaneRole | null) {
  return role ? ROLE_NAME[role] : "Workflow role";
}

/** The lane name from the diagram: Lender, Case Manager, ODR Platform, or Arbitrator. */
export function laneTitle(lane: string, role: LaneRole | null) {
  const cleaned = plainName(lane).replace(/\s*\([^)]*\)\s*$/, "").trim();
  if (cleaned) return cleaned;
  if (role) return roleLabel(role);
  return "Workflow role";
}

/** Diagram text with the institution name taken off. "CINA arbitration case" reads as "Arbitration case". */
export function plainName(name: string) {
  const cleaned = name
    .replace(/\s+by\s+CINA\b/gi, "")
    .replace(/\bCINA\b/gi, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([,:])/g, "$1")
    .replace(/^[\s,:-]+|[\s,:-]+$/g, "")
    .trim();
  if (!cleaned) return "";
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export type FlowPhase = { id: string; en: string; ar: string; nodeIds: string[] };

export const PHASE_RULES: { id: string; en: string; ar: string; test: RegExp }[] = [
  { id: "filing", en: "Filing", ar: "الإيداع", test: /upload|scrutin|loan default|case file/i },
  { id: "notice", en: "Notice", ar: "الإخطار", test: /notice|objection|postal|service proved|re-serve/i },
  { id: "commence", en: "Commencement", ar: "البدء", test: /commence/i },
  { id: "appoint", en: "Appointment", ar: "التعيين", test: /appoint|disclos/i },
  { id: "hearing", en: "Hearing", ar: "الجلسة", test: /hearing|statement of claim|\bsoc\b|sec 17|ex-?parte|evidence|appear|contested/i },
  { id: "award", en: "Award", ar: "الحكم", test: /award|reserve/i },
];

/** The journey phase for a stage name. Unmatched text stays with the previous phase. */
export function stepPhase(name: string) {
  return PHASE_RULES.find((item) => item.test.test(name)) ?? null;
}

export function categoryName(id: string, locale: string) {
  const rule = PHASE_RULES.find((item) => item.id === id);
  if (!rule) return id;
  return locale === "ar" ? rule.ar : rule.en;
}

/** Stages in the same left-to-right order as the diagram. Decisions stay off the bar. */
export function flowStages(diagram: BpmnDiagram) {
  return [...diagram.nodes].filter((node) => node.kind !== "gateway").sort((a, b) => a.x - b.x || a.y - b.y);
}

const STAGE_WORDS: [RegExp, string][] = [
  [/loan default|^start\b/i, "Start"],
  [/upload/i, "Upload Files"],
  [/scrutin/i, "Scrutinise"],
  [/issue notice/i, "Notice"],
  [/serve notice/i, "Serve notice"],
  [/15 days|postal/i, "Wait 18"],
  [/objection/i, "Objection"],
  [/issue commencement/i, "Commence"],
  [/serve commencement/i, "Send letter"],
  [/appoint arbitrator/i, "Appoint"],
  [/appointment letter/i, "Appointment"],
  [/serve disclosure|hearing 1 vc/i, "Hearing link"],
  [/sec 12|accept and give/i, "Disclosure"],
  [/soc|sec 17 application/i, "Claim"],
  [/wait 7/i, "Wait 7"],
  [/conduct hearing 1/i, "Hearing"],
  [/pass ex-parte sec 17/i, "Sec 17"],
  [/wait 20/i, "Wait 20"],
  [/conduct hearing 2/i, "Second"],
  [/serve sec 17|hearing 2 vc/i, "Second link"],
  [/set ex-parte/i, "Ex-parte"],
  [/serve ex-parte/i, "Serve order"],
  [/evidence/i, "Evidence"],
  [/contested proceedings/i, "Contested"],
  [/reserve|close hearings/i, "Reserve"],
  [/pass and sign/i, "Award"],
  [/contested track/i, "Contested end"],
  [/serve award/i, "Dispatch"],
  [/award served/i, "Served"],
];

/** A short stage name, such as Start, Upload Files, or Scrutinise. */
export function stageLabel(name: string) {
  const hit = STAGE_WORDS.find(([test]) => test.test(name));
  if (hit) return hit[1];
  const words = plainName(name).replace(/[(),:;+]/g, " ").split(/\s+/).filter(Boolean);
  let out = "";
  for (const word of words.slice(0, 2)) {
    const next = out ? `${out} ${word}` : word;
    if (next.length > 16) break;
    out = next;
  }
  return out || "Stage";
}

/** The stage the bar should mark while the case sits on a step or on a decision between steps. */
export function stageFocus(diagram: BpmnDiagram, stages: BpmnNode[], currentId?: string) {
  const current = diagram.nodes.find((node) => node.id === currentId);
  if (!current) return stages[0]?.id;
  if (current.kind !== "gateway") return current.id;
  const seen = new Set<string>([current.id]);
  const queue = [current.id];
  while (queue.length) {
    const id = queue.shift()!;
    for (const edge of diagram.edges) {
      if (edge.kind !== "sequence" || edge.target !== id || seen.has(edge.source)) continue;
      if (stages.some((stage) => stage.id === edge.source)) return edge.source;
      seen.add(edge.source);
      queue.push(edge.source);
    }
  }
  return current.id;
}

/** A few phases for the case bar. The full BPMN stays in the workflow view. */
export function flowPhases(diagram: BpmnDiagram): FlowPhase[] {
  const ordered = [...diagram.nodes].sort((a, b) => a.x - b.x || a.y - b.y);
  const groups = new Map<string, FlowPhase>();
  const order: string[] = [];
  let lastId: string = PHASE_RULES[0].id;
  for (const node of ordered) {
    const rule = PHASE_RULES.find((item) => item.test.test(node.name));
    const id = rule?.id ?? lastId;
    if (rule) lastId = rule.id;
    if (!groups.has(id)) {
      const meta = PHASE_RULES.find((item) => item.id === id) ?? PHASE_RULES[0];
      order.push(id);
      groups.set(id, { id, en: meta.en, ar: meta.ar, nodeIds: [] });
    }
    groups.get(id)!.nodeIds.push(node.id);
  }
  return order.map((id) => groups.get(id)!);
}

/** Done, now, or pending for each phase, from where the case sits. */
export function phaseMark(phases: FlowPhase[], currentId?: string) {
  const at = currentId ? phases.findIndex((phase) => phase.nodeIds.includes(currentId)) : 0;
  const index = at < 0 ? 0 : at;
  return new Map(phases.map((phase, item) => [phase.id, item < index ? "done" : item === index ? "on" : ""] as const));
}

export type PaperSet = {
  /** Notice 1 follows the Notice phase. Notice 2 and 3 follow Commencement and Appointment. */
  notices: { code: "notice_1" | "notice_2" | "notice_3"; state: "done" | "on" }[];
  hearings: ("hearing_1" | "hearing_2" | "hearing_3")[];
  interim: boolean;
  award: boolean;
};

const NOTICE_PHASE = { notice: "notice_1", commence: "notice_2", appoint: "notice_3" } as const;

function atOrPast(diagram: BpmnDiagram, currentId: string | undefined, visited: string[], test: RegExp) {
  const current = diagram.nodes.find((node) => node.id === currentId);
  const targets = diagram.nodes.filter((node) => node.kind !== "gateway" && test.test(node.name));
  if (!targets.length || !current) return false;
  if (targets.some((node) => node.id === current.id || visited.includes(node.id))) return true;
  const earliest = Math.min(...targets.map((node) => node.x));
  return current.x >= earliest;
}

/** Documents that belong in the case tabs for the timeline phase the case has reached. */
export function papersForCase(diagram: BpmnDiagram, currentId: string | undefined, visited: string[] = []): PaperSet {
  const marks = phaseMark(flowPhases(diagram), currentId);
  const open = (id: string) => marks.get(id) === "done" || marks.get(id) === "on";
  const notices = (["notice", "commence", "appoint"] as const)
    .filter((id) => open(id))
    .map((id) => ({ code: NOTICE_PHASE[id], state: marks.get(id) === "done" ? ("done" as const) : ("on" as const) }));
  const hearingOpen = open("hearing") || open("award");
  const hearings: PaperSet["hearings"] = [];
  if (hearingOpen) hearings.push("hearing_1");
  if (hearingOpen && (open("award") || atOrPast(diagram, currentId, visited, /hearing\s*2/i))) hearings.push("hearing_2");
  if (hearingOpen && atOrPast(diagram, currentId, visited, /hearing\s*3/i)) hearings.push("hearing_3");
  const interim = atOrPast(diagram, currentId, visited, /(interim order|ex-parte order|section 17 order|sec\.?\s*17 order)/i);
  const award = marks.get("award") === "done" || (marks.get("award") === "on" && atOrPast(diagram, currentId, visited, /pass and sign|serve award/i));
  return { notices, hearings, interim, award };
}

/** Match a BPMN lane or pool name to a sign-in role. Platform stays a system lane. */
export function roleForLane(name: string): LaneRole | null {
  const text = name.toLowerCase();
  if (/platform|automated|system/.test(text)) return "platform";
  if (/arbitrator|tribunal/.test(text)) return "arbitrator";
  if (/case manager|registry|cina/.test(text) && !/arbitration \(odr\)/.test(text)) return "case_manager";
  if (/lender|claimant|bank/.test(text)) return "lender";
  if (/borrower|respondent|customer/.test(text)) return "customer";
  if (/finance|account/.test(text)) return "finance";
  if (/admin/.test(text)) return "admin";
  return null;
}

function kindOf(local: string, timer: boolean): BpmnKind | null {
  if (local === "startEvent") return "start";
  if (local === "endEvent") return "end";
  if (local === "userTask" || local === "task" || local === "manualTask" || local === "serviceTask" || local === "businessRuleTask") return "task";
  if (local === "sendTask" || local === "receiveTask") return "send";
  if (local === "intermediateCatchEvent" || local === "intermediateThrowEvent") return timer ? "timer" : "task";
  if (local === "exclusiveGateway" || local === "inclusiveGateway" || local === "parallelGateway" || local === "eventBasedGateway") return "gateway";
  if (local === "callActivity" || local === "subProcess") return "call";
  return null;
}

function num(value: string | null, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function children(element: Element, local: string) {
  return [...element.children].filter((child) => child.localName === local);
}

function desc(element: Element, local: string) {
  return [...element.getElementsByTagName("*")].filter((child) => child.localName === local);
}

function every(element: Element) {
  return [...element.getElementsByTagName("*")];
}

export function parseBpmn(xml: string, fileName = "workflow.bpmn"): BpmnDiagram {
  if (typeof DOMParser === "undefined") throw new Error("BPMN can only be read in the browser.");
  const doc = new DOMParser().parseFromString(xml, "text/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error("This file is not valid BPMN.");

  const boundsOf = new Map<string, { x: number; y: number; w: number; h: number }>();
  const pointsOf = new Map<string, { x: number; y: number }[]>();
  for (const shape of desc(doc.documentElement, "BPMNShape")) {
    const id = shape.getAttribute("bpmnElement");
    const box = children(shape, "Bounds")[0];
    if (!id || !box) continue;
    boundsOf.set(id, { x: num(box.getAttribute("x")), y: num(box.getAttribute("y")), w: num(box.getAttribute("width"), 100), h: num(box.getAttribute("height"), 80) });
  }
  for (const edge of desc(doc.documentElement, "BPMNEdge")) {
    const id = edge.getAttribute("bpmnElement");
    if (!id) continue;
    pointsOf.set(id, children(edge, "waypoint").map((point) => ({ x: num(point.getAttribute("x")), y: num(point.getAttribute("y")) })));
  }

  const laneByNode = new Map<string, { name: string; role: LaneRole | null }>();
  const lanes: BpmnDiagram["lanes"] = [];
  for (const lane of desc(doc.documentElement, "lane")) {
    const id = lane.getAttribute("id") ?? "";
    const name = lane.getAttribute("name") ?? "Lane";
    const role = roleForLane(name);
    const box = boundsOf.get(id) ?? { x: 0, y: 0, w: 0, h: 0 };
    lanes.push({ id, name, role, ...box });
    for (const ref of children(lane, "flowNodeRef")) {
      const nodeId = ref.textContent?.trim();
      if (nodeId) laneByNode.set(nodeId, { name, role });
    }
  }

  const pools: BpmnBox[] = desc(doc.documentElement, "participant").map((pool) => {
    const id = pool.getAttribute("id") ?? "";
    const box = boundsOf.get(id) ?? { x: 0, y: 0, w: 0, h: 0 };
    return { id, name: pool.getAttribute("name") ?? "", ...box };
  });

  const nodes: BpmnNode[] = [];
  for (const element of every(doc.documentElement)) {
    const kind = kindOf(element.localName, element.localName.includes("Event") && desc(element, "timerEventDefinition").length > 0);
    if (!kind) continue;
    if (element.parentElement && kindOf(element.parentElement.localName, false)) continue;
    const id = element.getAttribute("id");
    if (!id || nodes.some((node) => node.id === id)) continue;
    const lane = laneByNode.get(id);
    const box = boundsOf.get(id) ?? { x: 48 + nodes.length * 180, y: 48, w: kind === "start" || kind === "end" || kind === "timer" ? 36 : kind === "gateway" ? 50 : 140, h: kind === "start" || kind === "end" || kind === "timer" ? 36 : kind === "gateway" ? 50 : 80 };
    const duration = kind === "timer" ? desc(element, "timeDuration")[0]?.textContent?.match(/(\d+)D/i)?.[1] : undefined;
    nodes.push({ id, name: element.getAttribute("name")?.trim() || id, kind, lane: lane?.name ?? "", role: lane?.role ?? null, waitDays: duration ? Number(duration) : undefined, ...box });
  }

  const edges: BpmnEdge[] = [];
  for (const local of ["sequenceFlow", "messageFlow"] as const) {
    for (const flow of desc(doc.documentElement, local)) {
      const id = flow.getAttribute("id") ?? "";
      const source = flow.getAttribute("sourceRef") ?? "";
      const target = flow.getAttribute("targetRef") ?? "";
      if (!id || !source || !target) continue;
      edges.push({ id, name: flow.getAttribute("name")?.trim() ?? "", kind: local === "sequenceFlow" ? "sequence" : "message", source, target, points: pointsOf.get(id) ?? [] });
    }
  }

  const process = desc(doc.documentElement, "process")[0];
  if (!nodes.length) throw new Error("This BPMN has no steps.");
  return { fileName, processName: process?.getAttribute("name")?.trim() || fileName, lanes, pools, nodes, edges };
}

export function roleReport(diagram: BpmnDiagram): RoleMatch[] {
  const seen = new Set<string>();
  const rows: RoleMatch[] = [];
  const push = (name: string) => {
    const key = name.trim();
    if (!key || seen.has(key.toLowerCase())) return;
    seen.add(key.toLowerCase());
    const role = roleForLane(key);
    rows.push({ name: key, role, status: role === "platform" ? "system" : role ? "exists" : "missing" });
  };
  for (const lane of diagram.lanes) push(lane.name);
  return rows;
}

/** The notice, interim order, or award a stage is about to issue. Empty when the stage does not produce one. */
export function stageDocument(name: string):
  | { kind: "notice"; code: "notice_1" | "notice_2" | "notice_3"; title: string }
  | { kind: "interim"; title: string }
  | { kind: "award"; code: "award"; title: string }
  | null {
  if (/award/i.test(name) && !/hearing/i.test(name)) return { kind: "award", code: "award", title: "Final award" };
  if (/(interim order|ex-parte order|section 17 order|sec\.?\s*17 order)/i.test(name) && !/notice/i.test(name)) {
    return { kind: "interim", title: "Interim order 1" };
  }
  const numbered = name.match(/notice\s*([123])/i);
  if (numbered && /serve|issue|send|make/i.test(name)) {
    const digit = numbered[1] as "1" | "2" | "3";
    return { kind: "notice", code: `notice_${digit}`, title: `Notice ${digit}` };
  }
  if (/^(serve|issue|send)\s+notice\b/i.test(name)) return { kind: "notice", code: "notice_1", title: "Notice 1" };
  return null;
}

/** Yes / No on a gateway, plus any extra wording such as "return for correction". */
export function choiceWord(name: string) {
  const yes = name.match(/^yes\b:?\s*(.*)$/i);
  if (yes) return { word: "yes" as const, detail: yes[1].trim() };
  const no = name.match(/^no\b:?\s*(.*)$/i);
  if (no) return { word: "no" as const, detail: no[1].trim() };
  return { word: "other" as const, detail: name.trim() };
}

export function sequenceFrom(diagram: BpmnDiagram, nodeId: string) {
  return diagram.edges.filter((edge) => edge.kind === "sequence" && edge.source === nodeId);
}

/** The forward branch. Loops such as "return" and "re-serve" wait until someone picks them. */
export function preferredEdge(diagram: BpmnDiagram, nodeId: string) {
  const outs = sequenceFrom(diagram, nodeId);
  if (outs.length <= 1) return outs[0] ?? null;
  const forward = outs.filter((edge) => !/return|re-serve|correction/i.test(edge.name));
  const pool = forward.length ? forward : outs;
  const node = (id: string) => diagram.nodes.find((item) => item.id === id);
  return pool.find((edge) => {
    const target = node(edge.target);
    return target && target.kind !== "call" && target.kind !== "end";
  }) ?? pool[0];
}

/** A walk that enters every branch once, including the loops, without spinning. */
export function coverageTour(diagram: BpmnDiagram): string[] {
  const start = diagram.nodes.find((node) => node.kind === "start");
  if (!start) return [];
  const bySource = new Map<string, BpmnEdge[]>();
  for (const edge of diagram.edges) {
    if (edge.kind !== "sequence") continue;
    const list = bySource.get(edge.source) ?? [];
    list.push(edge);
    bySource.set(edge.source, list);
  }
  const used = new Set<string>();
  const seen = new Set<string>();
  const path: string[] = [];
  let guard = Math.max(diagram.nodes.length, 1) * Math.max(diagram.edges.length, 1) * 2;
  const rank = (edge: BpmnEdge) => {
    const target = diagram.nodes.find((node) => node.id === edge.target);
    const back = seen.has(edge.target) ? 20 : 0;
    const side = target && (target.kind === "call" || target.kind === "end") ? 5 : 0;
    const loop = /return|re-serve|correction/i.test(edge.name) ? 10 : 0;
    return back + side + loop;
  };
  const walk = (id: string, stack: Set<string>) => {
    if (guard-- <= 0) return;
    path.push(id);
    if (stack.has(id)) return;
    seen.add(id);
    stack.add(id);
    const edges = [...(bySource.get(id) ?? [])].sort((a, b) => rank(a) - rank(b));
    for (const edge of edges) {
      if (used.has(edge.id)) continue;
      used.add(edge.id);
      walk(edge.target, stack);
    }
    stack.delete(id);
  };
  walk(start.id, new Set());
  return path;
}

export function diagramBounds(diagram: BpmnDiagram) {
  const boxes = [
    ...diagram.pools.map((box) => [box.x, box.y, box.x + box.w, box.y + box.h]),
    ...diagram.lanes.map((box) => [box.x, box.y, box.x + box.w, box.y + box.h]),
    ...diagram.nodes.map((box) => [box.x, box.y, box.x + box.w, box.y + box.h]),
    ...diagram.edges.flatMap((edge) => edge.points.map((point) => [point.x, point.y, point.x, point.y])),
  ];
  if (!boxes.length) return { x: 0, y: 0, w: 640, h: 360 };
  const minX = Math.min(...boxes.map((box) => box[0]));
  const minY = Math.min(...boxes.map((box) => box[1]));
  const maxX = Math.max(...boxes.map((box) => box[2]));
  const maxY = Math.max(...boxes.map((box) => box[3]));
  return { x: minX - 24, y: minY - 24, w: maxX - minX + 80, h: maxY - minY + 80 };
}
