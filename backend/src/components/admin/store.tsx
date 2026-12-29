"use client";

import { at, DEMO, SITE_ID, SULHE } from "@/lib/site";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  advanceCase,
  rewindCase,
  seatArbitrator,
  caseFromRow,
  DEFAULT_FLOW,
  applyDocumentPod,
  markCasePod,
  MILESTONES,
  awardFromHearing,
  recordRuling,
  skipToHearing,
  casesForStages,
  type PodApplyResult,
  simulateToAward,
  type CaseFile,
  type CaseUpload,
  type ImportRow,
  type HearingLine,
  type MilestoneCode,
  type StageConfig,
  type Staff,
  type DatasetKey,
} from "@/data/registry";
import { demoPack } from "@/data/demo";
import { alignHdrProcesses, isMilestoneStep, retargetProcessCases, SEED_PROCESSES, withInstitutionNames, withShorts, type ProcessProfile } from "@/data/processes";
import { choiceWord, coverageTour, laneTitle, papersForCase, parseBpmn, plainName, preferredEdge, roleReport, sequenceFrom, stageDocument, type PaperSet } from "@/lib/bpmn";
import {
  SEED_MASTERS,
  SEED_TEMPLATES,
  SEED_USERS,
  type DeskRole,
  type MasterKey,
  type MasterRow,
  type Template,
  type TemplateKind,
  type User,
} from "@/data/masters";
import { LEGACY_BRANDS, PLATFORM_BRAND } from "@/lib/brand";
import { DEFAULT_MAIL, SEED_MAIL, type MailConfig, type MailMessage } from "@/data/mail";
import { setCurrency, type CurrencyCode } from "@/lib/currency";
import { demoChats, demoMail, isDemoId } from "@/lib/demo-live";
import { caseThreadId, chatId, SEED_CHATS, seedActivities, type ChatFile, type ChatThread, type PlannedActivity, type Transcript } from "@/data/chat";
import { settlePlatforms, type Platform } from "@/data/platforms";
import { activeTenantId, cloneProcess, ensurePlatformSamples, isPlatformRole, settleTenants, settingsFrom, type Tenant, type TenantSettings } from "@/data/tenants";
import { canAdvance, canSeeCase, MENU_KEYS, parseSession, ROLE_ACCESS, SESSION_KEY, type Action, type NavKey, type Session } from "@/lib/session";
import { applySiteTheme, DEFAULT_FONTS, SITE_FONT_KEY, SITE_THEME_EVENT, SITE_THEME_KEY, type FontChoice, type ThemeKey } from "@/lib/themes";
import type { PodUpdate } from "@/lib/docno";
import { formatWhen, nextFreeSlots, parseWhen } from "@/lib/slots";
import { FLOW_ID, flowSheet, loadFlow } from "@/lib/live-flow";
import { act, fetchCase, fetchLive, paperUrl, isoDay, LIVE, liveMasters, liveTenants, liveUsers, slotOf, tenantIdOf, toCaseFile, type ActReply } from "@/lib/live-desk";

export type DocRequest = { caseId: string; kind: TemplateKind; code?: MilestoneCode; title: string };

export type ComposeDraft = { to: string; cc: string; subject: string; body: string; caseId: string; inReplyTo: string; docs: DocRequest[] };

export type BookingRequest = { caseId: string; code: HearingLine["code"] };
export type TaskRequest = { caseId: string; due: string };

export { THEMES, THEME_META, type ThemeKey } from "@/lib/themes";

export type Prefs = {
  theme: ThemeKey;
  menu: "top" | "side";
  collapsed: boolean;
  logo: string | null;
  orgName: string;
  fonts: FontChoice;
  currency: CurrencyCode;
  dataset: DatasetKey;
  /** Which bank process the registry is set to run. */
  processId: string;
  /** Platform the super admin is configuring. BharatNyay or Sulh. */
  platformId: string;
  /** Tenant a super admin has opened. Empty means every tenant of the open platform. */
  tenantId: string;
};

export const DEFAULT_PREFS: Prefs = { theme: "emerald", menu: "top", collapsed: false, logo: null, orgName: PLATFORM_BRAND, fonts: DEFAULT_FONTS, currency: SULHE ? "AED" : "INR", dataset: SULHE ? "uae" : "in", processId: "odr", platformId: SITE_ID, tenantId: "" };

type Saved = {
  cases: CaseFile[];
  users: User[];
  templates: Template[];
  masters: Record<MasterKey, MasterRow[]>;
  flow: StageConfig[];
  processes: ProcessProfile[];
  platforms: Platform[];
  tenants: Tenant[];
  serial: number;
  prefs: Prefs;
  mail: MailMessage[];
  mailConfig: MailConfig;
  chats: ChatThread[];
  transcripts: Transcript[];
  activities: PlannedActivity[];
  /** Imported BPMN shared by every bank process. */
  bpmn: { fileName: string; xml: string } | null;
  /** Menus each role sees, when different from the built-in default. */
  roleMenus: Partial<Record<DeskRole, NavKey[]>>;
};

const STORAGE = "sulh-desk-v2";

const SERVER = "\u0000server";
const noSubscribe = () => () => {};

type RegistryApi = Saved & {
  viewer: Session | null;
  compose: ComposeDraft | null;
  openCompose: (draft: Partial<ComposeDraft>) => void;
  closeCompose: () => void;
  booking: BookingRequest | null;
  openBooking: (caseId: string, code: HearingLine["code"]) => void;
  closeBooking: () => void;
  tasking: TaskRequest | null;
  openTask: (caseId?: string, due?: string) => void;
  closeTask: () => void;
  scheduleHearing: (caseId: string, code: HearingLine["code"], when: string, mode: string) => void;
  assignStaff: (caseId: string, patch: { caseManager?: string; arbitrator?: string }) => void;
  /** Claimant choice from the notice link. Returns a short status for the public page. */
  appointFromNotice: (caseId: string, name: string) => "ok" | "missing" | "closed" | "early" | "full";
  sessionReady: boolean;
  /** Read one case again, with its full history. Only does something on real data. */
  refreshCase: (id: string) => void;
  allCases: CaseFile[];
  can: (action: Action) => boolean;
  mayAdvance: (file: CaseFile) => boolean;
  saveMailConfig: (config: MailConfig) => void;
  addMail: (message: MailMessage) => void;
  updateMail: (ids: string[], patch: Partial<MailMessage>) => void;
  purgeMail: (ids: string[]) => void;
  mergeInbox: (messages: MailMessage[]) => number;
  addUpload: (caseId: string, upload: CaseUpload) => void;
  removeUpload: (caseId: string, uploadId: string) => void;
  logActivity: (caseId: string, text: string) => void;
  /** Write an interim order or the final award onto the case from the hearing bench. */
  issueRuling: (caseId: string, kind: "interim" | "award", body: string) => void;
  /** After a hearing, either send an interim order and open the next sitting, or pass the award. */
  ruling: { caseId: string } | null;
  openRuling: (caseId: string) => void;
  closeRuling: () => void;
  finishHearing: (caseId: string, kind: "interim" | "award", body: string) => void;
  /** The signed-in user's id in `users` (sessions from older sign-ins may only carry an email). */
  me: string;
  createChat: (draft: { title: string; caseId: string; members: string[] }) => string;
  addChatMembers: (threadId: string, userIds: string[]) => void;
  removeChatMember: (threadId: string, userId: string) => void;
  sendChat: (threadId: string, text: string, files: ChatFile[]) => void;
  markChatRead: (threadId: string) => void;
  saveTranscript: (transcript: Transcript) => void;
  /** The case's chatter thread, whether or not the viewer follows it. */
  caseThread: (caseId: string) => ChatThread | undefined;
  postToCase: (caseId: string, text: string, files: ChatFile[], note: boolean) => void;
  followCase: (caseId: string, userIds: string[], follow: boolean) => void;
  scheduleActivity: (activity: Omit<PlannedActivity, "id" | "createdBy" | "createdAt">) => void;
  finishActivity: (id: string, feedback: string) => void;
  rescheduleActivity: (id: string, due: string) => void;
  cancelActivity: (id: string) => void;
  toast: string | null;
  jobs: number;
  focus: string;
  doc: DocRequest | null;
  importing: boolean;
  podding: boolean;
  setFocus: (focus: string) => void;
  notify: (message: string) => void;
  advanceAll: () => void;
  advanceOne: (id: string) => void;
  rewindOne: (id: string) => void;
  markPod: () => void;
  markOne: (id: string) => void;
  advanceMany: (ids: string[]) => void;
  markMany: (ids: string[]) => void;
  duplicateCases: (ids: string[]) => void;
  removeCases: (ids: string[]) => void;
  runDemo: () => void;
  openImport: () => void;
  closeImport: () => void;
  openPod: () => void;
  closePod: () => void;
  importCases: (rows: ImportRow[]) => string;
  importPod: (loans: string[]) => number;
  importDocumentPod: (rows: PodUpdate[]) => PodApplyResult;
  openDoc: (request: DocRequest) => void;
  closeDoc: () => void;
  saveUser: (user: User) => void;
  saveTemplate: (template: Template) => void;
  removeTemplate: (id: string) => void;
  saveMaster: (key: MasterKey, row: MasterRow) => void;
  removeMaster: (key: MasterKey, id: string) => void;
  /** Save a role's menus. Null restores the built-in default. */
  saveRoleMenus: (role: DeskRole, menus: NavKey[] | null) => void;
  saveStage: (stage: StageConfig) => void;
  saveProcesses: (processes: ProcessProfile[]) => void;
  importBpmn: (xml: string, fileName: string) => void;
  clearBpmn: () => void;
  /** Move one BPMN step. Timers do not wait. A flow id picks a gateway branch. */
  stepFlow: (caseId: string, flowId?: string) => void;
  /** Record what was done on this step, then move. A yes/no choice is taken when the next node is a gateway. */
  completeStep: (caseId: string, input: { log: string; flowId?: string; choice?: "yes" | "no" }) => void;
  /** Move back one BPMN step, along the path this case already took. */
  stepBack: (caseId: string) => void;
  /** Walk every branch once and park the case on the award end. */
  coverFlow: (caseId: string) => void;
  resetDemo: () => void;
  loadSample: (dataset: DatasetKey) => void;
  /** Switch the running bank process and load a fresh set of cases on its stages. */
  runProcess: (processId: string, options?: { extra?: ProcessProfile; drop?: string }) => void;
  placeCase: (caseId: string, stageId: string) => void;
  savePrefs: (patch: Partial<Prefs> & { locale?: "en" | "ar" }) => void;
  /** The tenant currently open, when the desk is inside one bank. */
  tenant: Tenant | null;
  openTenant: (id: string) => void;
  closeTenant: () => void;
  /** Copy platform settings onto a new bank and create its tenant admin. */
  createTenant: (input: { name: string; product: string; code: string; adminName: string; adminEmail: string; theme: ThemeKey; logo: string | null; locale: "en" | "ar"; dataset: DatasetKey; sample: boolean; fonts?: Prefs["fonts"]; menu?: Prefs["menu"]; collapsed?: boolean; currency?: Prefs["currency"] }) => string | false;
  /** Update a tenant's name or settings. A tenant admin cannot change the attached workflow. */
  patchTenant: (id: string, patch: { name?: string; code?: string; settings?: Partial<TenantSettings> }) => void;
  /** The platform whose website and defaults are open. */
  platform: Platform;
  /** Every platform, including the one that is not open. */
  platforms: Platform[];
  /** Every tenant, including those on the other platform. */
  allTenants: Tenant[];
  openPlatform: (id: string) => void;
  patchPlatform: (id: string, patch: Partial<Omit<Platform, "id">>) => void;
};

const RegistryContext = createContext<RegistryApi | null>(null);

function fresh(): Saved {
  const prefs = { ...DEFAULT_PREFS };
  const settled = ensurePlatformSamples({ prefs, users: SEED_USERS, cases: [], processes: SEED_PROCESSES, tenants: [] });
  return {
    cases: settled.cases,
    users: settled.users,
    templates: SEED_TEMPLATES,
    masters: SEED_MASTERS,
    flow: DEFAULT_FLOW,
    processes: settled.processes,
    platforms: settlePlatforms(),
    tenants: settled.tenants,
    serial: 1,
    prefs: settled.prefs,
    mail: SEED_MAIL,
    mailConfig: DEFAULT_MAIL,
    chats: SEED_CHATS,
    transcripts: [],
    activities: seedActivities(),
    bpmn: null,
    roleMenus: {},
  };
}

/** What Sulhe's desk shows until its own data has arrived: no sample cases or people. */
function empty(): Saved {
  return { ...fresh(), cases: [], users: [], tenants: [], mail: [], chats: [], activities: [] };
}

/** A case's chatter starts with the viewer, the case manager and the arbitrator following it. */
function startCaseThread(data: Saved, caseId: string, me: string, at: string): ChatThread {
  const file = data.cases.find((item) => item.id === caseId);
  const staff = data.users.filter((user) => file && (user.name === file.caseManager || user.name === file.arbitrator)).map((user) => user.id);
  return {
    id: caseThreadId(caseId),
    title: file ? `${file.caseNumber} · ${file.customer}` : caseId,
    caseId,
    members: Array.from(new Set([me, ...staff].filter(Boolean))),
    createdBy: me,
    createdAt: at,
    messages: [],
    reads: { [me]: at },
  };
}

// The workspace shell renders nothing until the client session is read, so restoring here cannot change server markup.
function readBpmn(file: Saved["bpmn"]) {
  if (!file?.xml) return null;
  try {
    return parseBpmn(file.xml, file.fileName);
  } catch {
    return null;
  }
}

function normalizeSaved(saved: Partial<Saved> | null | undefined): Saved {
  if (!saved) return fresh();
  const mailConfig = {
    smtp: { ...DEFAULT_MAIL.smtp, ...saved.mailConfig?.smtp },
    imap: { ...DEFAULT_MAIL.imap, ...saved.mailConfig?.imap },
  };
  const prefs = { ...DEFAULT_PREFS, ...saved.prefs, tenantId: saved.prefs?.tenantId ?? "", platformId: saved.prefs?.platformId || SITE_ID };
  if (LEGACY_BRANDS.includes(prefs.orgName) && prefs.platformId === SITE_ID) prefs.orgName = PLATFORM_BRAND;
  const processes = withInstitutionNames(withShorts(Array.isArray(saved.processes) && saved.processes.length ? saved.processes : SEED_PROCESSES));
  const cases = (saved.cases ?? fresh().cases).map((file) =>
    file.lender === "HDFC" || file.claimant === "HDFC"
      ? { ...file, lender: file.lender === "HDFC" ? "HDB" : file.lender, claimant: file.claimant === "HDFC" ? "HDB" : file.claimant }
      : file,
  );
  const platforms = settlePlatforms(saved.platforms);
  const settled = ensurePlatformSamples({ prefs, users: saved.users?.length ? saved.users : SEED_USERS, cases, processes, tenants: saved.tenants });
  const open = settled.tenants.find((item) => item.id === settled.prefs.tenantId);
  if (open && (open.platformId || SITE_ID) !== (settled.prefs.platformId || SITE_ID)) settled.prefs.tenantId = "";
  const roleMenus: Saved["roleMenus"] = {};
  if (saved.roleMenus && typeof saved.roleMenus === "object") {
    for (const [role, list] of Object.entries(saved.roleMenus)) {
      if (!Array.isArray(list)) continue;
      roleMenus[role as DeskRole] = list.filter((item): item is NavKey => (MENU_KEYS as readonly string[]).includes(item));
    }
  }
  return { ...fresh(), ...saved, mailConfig, platforms, prefs: settled.prefs, processes: settled.processes, users: settled.users, cases: settled.cases, tenants: settled.tenants, roleMenus };
}

function restoreLocal(): Saved {
  if (typeof window === "undefined") return fresh();
  try {
    const raw = localStorage.getItem(STORAGE);
    if (!raw) return fresh();
    return normalizeSaved(JSON.parse(raw) as Partial<Saved>);
  } catch {
    return fresh();
  }
}

const PREFS_KEY = SULHE ? "sulhe-desk-prefs" : "bn-desk-prefs";
const noRefresh = () => {};
/** Invoice numbers already paid, so a charge shows as paid. Filled on each load. */
const PAID = new Set<string>();
/** Real cases, people and lists from Sulhe. Settings that only change how the desk looks stay in this browser. */
async function loadLive(paid: Set<string>): Promise<Saved> {
  const base = fresh();
  let prefs = base.prefs;
  try {
    prefs = { ...DEFAULT_PREFS, ...(JSON.parse(localStorage.getItem(PREFS_KEY) ?? "{}") as Partial<Prefs>), platformId: SITE_ID, currency: DEFAULT_PREFS.currency, dataset: DEFAULT_PREFS.dataset };
  } catch {
    /* keep the defaults */
  }
  // mail and chat are not connected yet: they show marked demo items, held in memory only
  const empty: Saved = { ...base, prefs, cases: [], users: [], tenants: [], mail: SULHE && !DEMO ? [] : demoMail(), chats: SULHE && !DEMO ? [] : demoChats(), transcripts: [], activities: [] };
  const [s, flow] = await Promise.all([fetchLive(), loadFlow()]);
  if (!s) return empty;
  paid.clear();
  for (const invoice of s.invoices ?? []) if (invoice.paid) paid.add(invoice.id);
  // the 29 stages come from the diagram; without the file the registry's own eight are shown
  const sheet = flowSheet(flow);
  prefs = { ...prefs, processId: sheet ? FLOW_ID : "odr" };
  const lenders = Array.from(new Set([...s.lists.lenders, ...s.cases.map((c) => c.lender)])).filter(Boolean).sort();
  if (prefs.tenantId && !lenders.some((name) => tenantIdOf(name) === prefs.tenantId)) prefs = { ...prefs, tenantId: "" };
  return {
    ...empty,
    prefs,
    processes: sheet ? [sheet] : empty.processes.filter((item) => item.id === "odr"),
    cases: s.cases.map((c) => toCaseFile(c, tenantIdOf(c.lender), paid)),
    users: liveUsers(s),
    tenants: liveTenants(lenders, (name) => settingsFrom(prefs, name, prefs.processId, null)),
    masters: liveMasters(s, base.masters),
  };
}

async function loadFromDb(): Promise<Saved> {
  const local = restoreLocal();
  try {
    const response = await fetch(at("/api/desk"));
    const body = (await response.json().catch(() => null)) as { ok?: boolean; data?: Partial<Saved> | null } | null;
    if (response.ok && body?.data) return normalizeSaved(body.data);
    // First run (or empty DB): seed Postgres from localStorage / defaults.
    await fetch(at("/api/desk"), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: local }),
    });
  } catch {
    /* keep local until the API is up */
  }
  return local;
}

export function RegistryProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Saved>(LIVE && SULHE ? empty : fresh);
  const [clientReady, setClientReady] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [jobs, setJobs] = useState(0);
  const [focus, setFocus] = useState<string>("all");
  const [doc, setDoc] = useState<DocRequest | null>(null);
  const [importing, setImporting] = useState(false);
  const [podding, setPodding] = useState(false);
  const [compose, setCompose] = useState<ComposeDraft | null>(null);
  const [booking, setBooking] = useState<BookingRequest | null>(null);
  const [ruling, setRuling] = useState<{ caseId: string } | null>(null);
  const [tasking, setTasking] = useState<TaskRequest | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const saveTimer = useRef<number | undefined>(undefined);
  const rawSession = useSyncExternalStore(noSubscribe, () => sessionStorage.getItem(SESSION_KEY), () => SERVER);
  const viewer = useMemo(() => (rawSession === SERVER ? null : parseSession(rawSession)), [rawSession]);

  // The first render matches the server (seed data). Hydrate from Postgres, with localStorage as a migration fallback.
  useEffect(() => {
    let cancel = false;
    void (LIVE ? loadLive(PAID) : loadFromDb()).then((saved) => {
      if (cancel) return;
      setData(saved);
      setClientReady(true);
    });
    return () => {
      cancel = true;
    };
  }, []);

  useEffect(() => {
    if (!clientReady) return;
    if (LIVE) {
      // real case data is never kept in the browser
      localStorage.setItem(PREFS_KEY, JSON.stringify(data.prefs));
      return;
    }
    localStorage.setItem(STORAGE, JSON.stringify(data));
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      void fetch(at("/api/desk"), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data }),
      }).catch(() => undefined);
    }, 500);
    return () => window.clearTimeout(saveTimer.current);
  }, [data, clientReady]);

  useEffect(() => {
    // real data has its own way to the diagram (lib/live-flow.ts)
    if (!clientReady || LIVE) return;
    const xml = data.bpmn?.xml ?? "";
    const sample = !xml || /CINA case manager|CINA institutional|name="CINA arbitration/i.test(xml) || data.bpmn?.fileName === "CINA-Arbitration-Workflow.bpmn";
    if (!sample) return;
    let cancel = false;
    void fetch(at("/vendor/bpmn/Arbitration-Workflow.bpmn"))
      .then((response) => (response.ok ? response.text() : Promise.reject(new Error("missing"))))
      .then((text) => {
        if (cancel) return;
        setData((prev) => {
          const current = prev.bpmn?.xml ?? "";
          const still = !current || /CINA case manager|CINA institutional|name="CINA arbitration/i.test(current) || prev.bpmn?.fileName === "CINA-Arbitration-Workflow.bpmn";
          if (!still || current === text) return prev;
          let diagram;
          try {
            diagram = parseBpmn(text, "Arbitration-Workflow.bpmn");
          } catch {
            return prev;
          }
          const before = prev.processes ?? SEED_PROCESSES;
          const processes = alignHdrProcesses(before, diagram) ?? before;
          const cases = retargetProcessCases(prev.cases, before, processes) ?? prev.cases;
          return { ...prev, bpmn: { fileName: "Arbitration-Workflow.bpmn", xml: text }, processes, cases };
        });
      })
      .catch(() => undefined);
    return () => {
      cancel = true;
    };
  }, [clientReady, data.bpmn]);

  useEffect(() => {
    if (!clientReady) return;
    const diagram = readBpmn(data.bpmn);
    if (!diagram) return;
    const before = data.processes ?? SEED_PROCESSES;
    const aligned = alignHdrProcesses(before, diagram);
    const processes = aligned ?? before;
    const cases = retargetProcessCases(data.cases, before, processes);
    if (!aligned && !cases) return;
    setData((prev) => ({ ...prev, processes, cases: cases ?? prev.cases }));
  }, [clientReady, data.bpmn, data.processes, data.cases]);

  // Another tab (often another signed-in person) saved: take its chats and transcripts so conversations stay live.
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key !== STORAGE || !event.newValue) return;
      try {
        const other = JSON.parse(event.newValue) as Partial<Saved>;
        setData((prev) => {
          const cases = other.cases ?? prev.cases;
          const sameCases = JSON.stringify(cases) === JSON.stringify(prev.cases);
          if (sameCases && !other.chats && !other.transcripts && !other.activities) return prev;
          return {
            ...prev,
            cases: sameCases ? prev.cases : cases,
            chats: other.chats ?? prev.chats,
            transcripts: other.transcripts ?? prev.transcripts,
            activities: other.activities ?? prev.activities,
            platforms: other.platforms ?? prev.platforms,
            prefs: other.prefs ? { ...prev.prefs, ...other.prefs } : prev.prefs,
          };
        });
      } catch {}
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  const scopeUser = viewer ? data.users.find((user) => user.id === viewer.userId || user.email === viewer.email) : undefined;
  const openId = activeTenantId(data.prefs.tenantId, viewer?.role, scopeUser?.tenantId);
  const openTenantRecord = openId ? data.tenants.find((tenant) => tenant.id === openId) : undefined;
  const platformList = settlePlatforms(data.platforms);
  const platformRecord = platformList.find((item) => item.id === (data.prefs.platformId || SITE_ID)) ?? platformList[0];
  const faced = openTenantRecord
    ? { ...data.prefs, ...openTenantRecord.settings, tenantId: openTenantRecord.id, platformId: platformRecord.id }
    : { ...data.prefs, theme: platformRecord.theme, logo: platformRecord.logo, orgName: platformRecord.name, fonts: platformRecord.fonts, platformId: platformRecord.id };

  // Formatting reads a module-level currency, so it must be set before children render.
  setCurrency(faced.currency);

  const fontKey = JSON.stringify(faced.fonts);
  const workspaceTheme = openTenantRecord?.settings.processId === "hdfc" ? "hdfc" : faced.theme;
  useEffect(() => {
    applySiteTheme(workspaceTheme);
    localStorage.setItem(SITE_THEME_KEY, workspaceTheme);
    localStorage.setItem(SITE_FONT_KEY, fontKey);
    window.dispatchEvent(new Event(SITE_THEME_EVENT));
  }, [workspaceTheme, fontKey]);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const refreshLive = useCallback((id: string) => {
    if (!LIVE || !/^\d+$/.test(id)) return;
    void fetchCase(id).then((c) => {
      if (!c) return;
      const file = toCaseFile(c, tenantIdOf(c.lender), PAID);
      setData((prev) => ({ ...prev, cases: prev.cases.map((item) => (item.id === id ? file : item)) }));
    });
  }, []);

  const pulse = useCallback(() => {
    setJobs(1);
    window.setTimeout(() => setJobs(0), 1000);
  }, []);

  const api = useMemo<RegistryApi>(() => {
    const scope = viewer ? data.users.find((user) => user.id === viewer.userId || user.email === viewer.email) : undefined;
    const tenantId = LIVE ? data.prefs.tenantId : activeTenantId(data.prefs.tenantId, viewer?.role, scope?.tenantId);
    const platforms = settlePlatforms(data.platforms);
    const platform = platforms.find((item) => item.id === (data.prefs.platformId || SITE_ID)) ?? platforms[0];
    const platformTenantIds = new Set(data.tenants.filter((item) => (item.platformId || SITE_ID) === platform.id).map((item) => item.id));
    // on real data Sulhe has already limited the rows to what this person may see
    const onPlatform = (id?: string) => LIVE || !isPlatformRole(viewer?.role) || (!id ? false : platformTenantIds.has(id));
    const scoped = Boolean(viewer) && (Boolean(tenantId) || (!LIVE && !isPlatformRole(viewer?.role)));
    const inScope = (id?: string) => !scoped || (id || "") === tenantId;
    const tenant = tenantId && onPlatform(tenantId) ? data.tenants.find((item) => item.id === tenantId) ?? null : null;
    const people = data.users.filter((user) => (user.role === "super_admin" || user.role === "admin" || onPlatform(user.tenantId)) && inScope(user.tenantId));
    const processes = data.processes.filter((process) => (!process.tenantId || onPlatform(process.tenantId)) && (inScope(process.tenantId) || process.id === tenant?.settings.processId));
    const prefs = tenant
      ? { ...data.prefs, ...tenant.settings, tenantId: tenant.id, platformId: platform.id }
      : { ...data.prefs, theme: platform.theme, logo: platform.logo, orgName: platform.name, fonts: platform.fonts, platformId: platform.id };
    const lockWorkflow = () => {
      if (viewer?.role !== "tenant_admin") return false;
      notify("This workflow was attached by the platform. You can change settings, not the stages.");
      return true;
    };
    const staff: Staff = {
      managers: people.filter((user) => user.active && user.role === "case_manager").map((user) => user.name),
      arbitrators: people.filter((user) => user.active && user.role === "arbitrator").map((user) => user.name),
    };
    const update = (patch: Partial<Saved>) => setData((prev) => ({ ...prev, ...patch }));
    const visible = viewer ? data.cases.filter((file) => onPlatform(file.tenantId) && inScope(file.tenantId) && (LIVE || canSeeCase(viewer, scope, file))) : [];
    const visibleIds = new Set(visible.map((file) => file.id));
    const mine = (message: MailMessage) =>
      (!scoped && isPlatformRole(viewer?.role)) ||
      Boolean(message.caseId && visibleIds.has(message.caseId)) ||
      [message.from, message.to, message.cc].some((field) => viewer && field.toLowerCase().includes(viewer.email.toLowerCase())) ||
      (LIVE && isDemoId(message.id));
    const patchCase = (id: string, change: (file: CaseFile) => CaseFile) =>
      setData((prev) => ({ ...prev, cases: prev.cases.map((file) => (file.id === id ? change(file) : file)) }));
    const issueStageDocument = (file: CaseFile, node: { name: string; kind: string }): CaseFile => {
      if (node.kind !== "send" && !/^serve\b/i.test(node.name)) return file;
      const paper = stageDocument(node.name);
      if (!paper) return file;
      const actor = viewer?.name || "System";
      const today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
      if (paper.kind === "notice") {
        return {
          ...file,
          notices: file.notices.map((line) =>
            line.code === paper.code && !line.sent
              ? { ...line, sent: "Just now", sentBy: actor, subject: paper.title, mode: line.mode || "Platform", pod: line.pod === "na" ? "pending" : line.pod }
              : line,
          ),
        };
      }
      if (paper.kind === "interim") {
        const blank = !file.interim.some((line) => line.pod !== "na");
        return {
          ...file,
          interim: file.interim.length
            ? file.interim.map((line, index) => (index === 0 && blank ? { ...line, date: today, pod: "pending", title: line.title || paper.title } : line))
            : [{ title: paper.title, date: today, pod: "pending" }],
        };
      }
      const blank = !file.awards.some((line) => line.pod !== "na");
      return {
        ...file,
        awards: file.awards.length
          ? file.awards.map((line, index) => (index === 0 && blank ? { ...line, date: today, pod: "pending", title: line.title || paper.title } : line))
          : [{ title: paper.title, date: today, pod: "pending" }],
      };
    };
    const issuePapers = (file: CaseFile, papers: PaperSet): CaseFile => {
      const actor = viewer?.name || "System";
      const today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
      const codes = new Set(papers.notices.map((item) => item.code));
      return {
        ...file,
        notices: file.notices.map((line) =>
          codes.has(line.code) && !line.sent
            ? { ...line, sent: "Just now", sentBy: actor, subject: line.subject || line.code, mode: line.mode || "Platform", pod: line.pod === "na" ? "pending" : line.pod }
            : line,
        ),
        hearings: file.hearings.map((line) =>
          papers.hearings.includes(line.code) && !line.outcome
            ? { ...line, outcome: "Listed", pod: line.pod === "na" ? "pending" : line.pod }
            : line,
        ),
        interim: papers.interim && !file.interim.some((line) => line.pod !== "na")
          ? file.interim.length
            ? file.interim.map((line, index) => (index === 0 ? { ...line, date: today, pod: "pending" } : line))
            : [{ title: "Interim order 1", date: today, pod: "pending" }]
          : file.interim,
        awards: papers.award && !file.awards.some((line) => line.pod !== "na")
          ? file.awards.length
            ? file.awards.map((line, index) => (index === 0 ? { ...line, date: line.date || today, pod: "pending" } : line))
            : [{ title: "Final award", date: today, pod: "pending" }]
          : file.awards,
      };
    };
    const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
    const me = viewer ? viewer.userId || scope?.id || viewer.email : "";
    const patchChat = (id: string, change: (thread: ChatThread) => ChatThread) =>
      setData((prev) => ({ ...prev, chats: prev.chats.map((thread) => (thread.id === id ? change(thread) : thread)) }));

    const applySample = (dataset: DatasetKey) => {
      const pack = demoPack(dataset);
      setData((prev) => {
        const person = viewer ? prev.users.find((user) => user.id === viewer.userId || user.email === viewer.email) : undefined;
        const id = activeTenantId(prev.prefs.tenantId, viewer?.role, person?.tenantId);
        const current = id ? prev.tenants.find((item) => item.id === id) : undefined;
        if (!current) {
          const platformId = prev.prefs.platformId || SITE_ID;
          return {
            ...prev,
            platforms: settlePlatforms(prev.platforms).map((item) => (item.id === platformId ? { ...item, dataset, currency: pack.currency } : item)),
            cases: pack.cases,
            users: pack.users,
            masters: pack.masters,
            flow: pack.flow,
            mail: pack.mail,
            chats: pack.chats,
            activities: pack.activities,
            transcripts: [],
            serial: 1,
            prefs: { ...prev.prefs, dataset, currency: pack.currency, processId: "odr" },
          };
        }
        const highest = prev.cases.reduce((max, file) => Math.max(max, Number(file.id) || 0), 9000);
        const sample = pack.cases.map((file, index) => {
          const nextId = String(highest + 1 + index);
          return { ...file, id: nextId, caseNumber: `${current.code}/2026/${nextId}`, tenantId: current.id, lender: current.name, claimant: current.name };
        });
        return {
          ...prev,
          cases: [...prev.cases.filter((file) => file.tenantId !== current.id), ...sample],
          tenants: prev.tenants.map((item) =>
            item.id === current.id ? { ...item, settings: { ...item.settings, dataset, currency: pack.currency } } : item,
          ),
        };
      });
    };

    const runningProcess = () => (data.processes?.length ? data.processes : SEED_PROCESSES).find((item) => item.id === prefs.processId);
    /** Bank sheets move by their own stages. ODR keeps the milestone path. */
    const sheetFor = (file?: CaseFile) => {
      const process = runningProcess();
      if (!process || !file?.stageId || process.steps.every((step) => isMilestoneStep(step.id))) return null;
      return process.steps.some((step) => step.id === file.stageId) ? process : null;
    };
    const stageWord = (file: CaseFile) => {
      const step = sheetFor(file)?.steps.find((item) => item.id === file.stageId);
      const word = step?.short?.trim();
      return word && word.length > 1 ? word : step?.name || "the next stage";
    };
    const shiftOnSheet = (file: CaseFile, direction: 1 | -1): CaseFile | null => {
      const process = sheetFor(file);
      if (!process) return null;
      const index = process.steps.findIndex((step) => step.id === file.stageId);
      const next = index + direction;
      if (index < 0 || next < 0 || next >= process.steps.length) return null;
      const step = process.steps[next];
      const milestone: MilestoneCode = isMilestoneStep(step.id)
        ? step.id
        : MILESTONES[Math.min(MILESTONES.length - 1, Math.round((next / Math.max(process.steps.length - 1, 1)) * (MILESTONES.length - 1)))];
      return {
        ...file,
        stageId: step.id,
        milestone,
        locked: next === process.steps.length - 1,
        updated: "Just now",
        activity: [{ when: "Just now", at: new Date().toISOString(), text: direction > 0 ? `Moved to ${step.name}.` : `Moved back to ${step.name}.` }, ...file.activity],
      };
    };

    const built: RegistryApi = {
      ...data,
      prefs,
      users: people,
      processes,
      tenants: (LIVE || isPlatformRole(viewer?.role) ? data.tenants.filter((item) => (item.platformId || SITE_ID) === platform.id) : data.tenants.filter((item) => item.id === (scope?.tenantId || ""))),
      allTenants: LIVE || isPlatformRole(viewer?.role) ? data.tenants : data.tenants.filter((item) => item.id === (scope?.tenantId || "")),
      platform,
      platforms: LIVE ? platforms.filter((item) => item.id === SITE_ID) : platforms,
      tenant,
      cases: visible,
      allCases: data.cases,
      refreshCase: noRefresh,
      mail: data.mail.filter(mine),
      chats: data.chats.filter((thread) => thread.members.includes(me) || (LIVE && isDemoId(thread.id))),
      me,
      createChat({ title, caseId, members }) {
        const id = chatId();
        const now = new Date().toISOString();
        const thread: ChatThread = {
          id,
          title,
          caseId,
          members: Array.from(new Set([me, ...members])),
          createdBy: me,
          createdAt: now,
          messages: [],
          reads: { [me]: now },
        };
        setData((prev) => ({ ...prev, chats: [thread, ...prev.chats] }));
        return id;
      },
      addChatMembers(threadId, userIds) {
        patchChat(threadId, (thread) => ({ ...thread, members: Array.from(new Set([...thread.members, ...userIds])) }));
      },
      removeChatMember(threadId, userId) {
        patchChat(threadId, (thread) => ({ ...thread, members: thread.members.filter((member) => member !== userId) }));
      },
      sendChat(threadId, text, files) {
        const at = new Date().toISOString();
        patchChat(threadId, (thread) => ({
          ...thread,
          messages: [...thread.messages, { id: chatId(), from: me, text, at, files }],
          reads: { ...thread.reads, [me]: at },
        }));
      },
      markChatRead(threadId) {
        const at = new Date().toISOString();
        patchChat(threadId, (thread) => ({ ...thread, reads: { ...thread.reads, [me]: at } }));
      },
      caseThread: (caseId) => data.chats.find((thread) => thread.id === caseThreadId(caseId)),
      postToCase(caseId, text, files, note) {
        const at = new Date().toISOString();
        const message = { id: chatId(), from: me, text, at, files, ...(note ? { kind: "note" as const } : {}) };
        setData((prev) => {
          const id = caseThreadId(caseId);
          const thread = prev.chats.find((item) => item.id === id) ?? startCaseThread(prev, caseId, me, at);
          const next = { ...thread, messages: [...thread.messages, message], reads: { ...thread.reads, [me]: at } };
          return { ...prev, chats: [next, ...prev.chats.filter((item) => item.id !== id)] };
        });
      },
      followCase(caseId, userIds, follow) {
        setData((prev) => {
          const id = caseThreadId(caseId);
          const thread = prev.chats.find((item) => item.id === id) ?? startCaseThread(prev, caseId, me, new Date().toISOString());
          const members = follow ? Array.from(new Set([...thread.members, ...userIds])) : thread.members.filter((member) => !userIds.includes(member));
          return { ...prev, chats: [{ ...thread, members }, ...prev.chats.filter((item) => item.id !== id)] };
        });
      },
      scheduleActivity(activity) {
        const text = `Task scheduled: ${activity.summary} (${activity.due})`;
        setData((prev) => ({
          ...prev,
          activities: [...prev.activities, { ...activity, id: chatId(), createdBy: me, createdAt: new Date().toISOString() }],
          cases: prev.cases.map((file) =>
            file.id === activity.caseId
              ? { ...file, activity: [{ when: "Just now", at: new Date().toISOString(), text }, ...file.activity], updated: "Just now" }
              : file,
          ),
        }));
      },
      finishActivity(id, feedback) {
        setData((prev) => {
          const done = prev.activities.find((item) => item.id === id);
          if (!done) return prev;
          const text = `Activity done: ${done.summary}${feedback.trim() ? ` — ${feedback.trim()}` : ""}`;
          return {
            ...prev,
            activities: prev.activities.filter((item) => item.id !== id),
            cases: prev.cases.map((file) =>
              file.id === done.caseId ? { ...file, activity: [{ when: "Just now", at: new Date().toISOString(), text }, ...file.activity], updated: "Just now" } : file,
            ),
          };
        });
      },
      rescheduleActivity(id, due) {
        setData((prev) => ({ ...prev, activities: prev.activities.map((item) => (item.id === id ? { ...item, due } : item)) }));
      },
      cancelActivity(id) {
        setData((prev) => ({ ...prev, activities: prev.activities.filter((item) => item.id !== id) }));
      },
      saveTranscript(transcript) {
        setData((prev) => ({
          ...prev,
          transcripts: [transcript, ...prev.transcripts.filter((item) => item.id !== transcript.id)],
          cases: prev.cases.map((file) =>
            file.id === transcript.caseId
              ? { ...file, activity: [{ when: "Just now", at: new Date().toISOString(), text: `Hearing transcript saved (${transcript.lines.length} lines)` }, ...file.activity], updated: "Just now" }
              : file,
          ),
        }));
      },
      viewer,
      compose,
      openCompose: (draft) => setCompose({ to: "", cc: "", subject: "", body: "", caseId: "", inReplyTo: "", docs: [], ...draft }),
      closeCompose: () => setCompose(null),
      booking,
      openBooking: (caseId, code) => setBooking({ caseId, code }),
      closeBooking: () => setBooking(null),
      tasking,
      openTask: (caseId = "", due = "") => setTasking({ caseId, due }),
      closeTask: () => setTasking(null),
      scheduleHearing(caseId, code, when, mode) {
        patchCase(caseId, (file) => ({
          ...file,
          updated: "Just now",
          hearings: file.hearings.map((line) => (line.code === code ? { ...line, when, mode, outcome: "Listed" } : line)),
          activity: [{ when: "Just now", at: new Date().toISOString(), text: `Hearing scheduled for ${when} (${mode})` }, ...file.activity],
        }));
      },
      assignStaff(caseId, patch) {
        const current = data.cases.find((item) => item.id === caseId);
        if (!current) return;
        const caseManager = patch.caseManager === undefined ? current.caseManager : patch.caseManager;
        const arbitrator = patch.arbitrator === undefined ? current.arbitrator : patch.arbitrator;
        let next = current;
        const notes: string[] = [];
        if (caseManager !== current.caseManager) notes.push(caseManager ? `Case manager set to ${caseManager}` : "Case manager cleared");
        if (arbitrator !== current.arbitrator) {
          if (!arbitrator) {
            next = {
              ...next,
              arbitrator: "",
              appointment: "",
              hearings: next.hearings.map((line) => (line.outcome === "Heard" ? line : { ...line, booked: false })),
            };
            notes.push("Arbitrator cleared");
          } else {
            const slots = nextFreeSlots(data.cases, arbitrator, prefs.dataset, 3, caseId);
            const when = slots[0] ? formatWhen(slots[0]) : "";
            next = seatArbitrator(next, arbitrator, slots, "institution", `Registry set the arbitrator to ${arbitrator}${when ? `. Hearing 1 is listed for ${when}` : ""}.`);
          }
        }
        if (next === current && !notes.length) return;
        if (notes.length) {
          next = {
            ...next,
            caseManager,
            updated: "Just now",
            activity: [{ when: "Just now", at: new Date().toISOString(), text: `${notes.join(". ")}.` }, ...next.activity],
          };
        } else if (caseManager !== next.caseManager) {
          next = { ...next, caseManager };
        }
        update({ cases: data.cases.map((file) => (file.id === caseId ? next : file)) });
        notify("Case team updated.");
      },
      appointFromNotice(caseId, name) {
        const file = data.cases.find((item) => item.id === caseId);
        if (!file) return "missing";
        const reachedHearing = MILESTONES.indexOf(file.milestone) >= MILESTONES.indexOf("hearing_1");
        if (file.appointment === "claimant" || (file.arbitrator && (file.appointment || reachedHearing))) return "closed";
        const slots = nextFreeSlots(data.cases, name, prefs.dataset, 3, caseId);
        if (!slots.length) return "full";
        const listed = formatWhen(slots[0]);
        const note = file.milestone.startsWith("notice") ? undefined : `Claimant appointed ${name}. Hearing 1 is listed for ${listed}.`;
        let next = seatArbitrator(file, name, slots, "claimant", note);
        const context = { cases: data.cases.map((item) => (item.id === caseId ? next : item)), dataset: prefs.dataset };
        while (MILESTONES.indexOf(next.milestone) < MILESTONES.indexOf("notice_1")) {
          const stepped = advanceCase(next, data.flow, staff, context);
          if (!stepped) break;
          next = stepped;
        }
        next = skipToHearing(next, data.flow);
        update({ cases: data.cases.map((item) => (item.id === caseId ? next : item)) });
        return "ok";
      },
      sessionReady: rawSession !== SERVER,
      can: (action) => Boolean(viewer && ROLE_ACCESS[viewer.role].can.includes(action)),
      mayAdvance: (file) => Boolean(viewer && canAdvance(viewer, file)),
      saveMailConfig(config) {
        update({ mailConfig: config });
        notify("Mail settings saved.");
      },
      addMail(message) {
        setData((prev) => ({ ...prev, mail: [message, ...prev.mail] }));
      },
      updateMail(ids, patch) {
        const wanted = new Set(ids);
        setData((prev) => ({ ...prev, mail: prev.mail.map((message) => (wanted.has(message.id) ? { ...message, ...patch } : message)) }));
      },
      purgeMail(ids) {
        const wanted = new Set(ids);
        setData((prev) => ({ ...prev, mail: prev.mail.filter((message) => !wanted.has(message.id)) }));
      },
      mergeInbox(messages) {
        const known = new Set(data.mail.map((message) => message.messageId));
        const fresh = messages.filter((message) => !known.has(message.messageId));
        if (fresh.length) setData((prev) => ({ ...prev, mail: [...fresh, ...prev.mail] }));
        return fresh.length;
      },
      addUpload(caseId, upload) {
        patchCase(caseId, (file) => ({
          ...file,
          files: [upload, ...(file.files ?? [])],
          activity: [{ when: "Just now", at: new Date().toISOString(), text: `${upload.category} uploaded: ${upload.name}` }, ...file.activity],
          updated: "Just now",
        }));
      },
      logActivity(caseId, text) {
        patchCase(caseId, (file) => ({ ...file, activity: [{ when: "Just now", at: new Date().toISOString(), text }, ...file.activity], updated: "Just now" }));
      },
      issueRuling(caseId, kind, body) {
        if (!body.trim()) return;
        patchCase(caseId, (file) => recordRuling(file, kind, body));
      },
      ruling,
      openRuling: (caseId) => setRuling({ caseId }),
      closeRuling: () => setRuling(null),
      finishHearing(caseId, kind, body) {
        const file = data.cases.find((item) => item.id === caseId);
        const clean = body.trim();
        if (!file || !clean || !file.milestone.startsWith("hearing")) return;
        const recorded = recordRuling(file, kind, clean);
        recorded.activity = [{ when: "Just now", at: new Date().toISOString(), text: `${kind === "award" ? "Final award" : "Interim order"} sent to ${file.customer}.` }, ...recorded.activity];
        const context = { cases: data.cases, dataset: prefs.dataset };
        let next = recorded;
        let follow: HearingLine["code"] | null = null;
        if (kind === "award") {
          next = awardFromHearing(recorded, data.flow) ?? recorded;
        } else if (file.milestone === "hearing_1" || file.milestone === "hearing_2") {
          const stepped = advanceCase(recorded, data.flow, staff, context);
          if (stepped) {
            next = stepped;
            follow = stepped.milestone.startsWith("hearing") ? (stepped.milestone as HearingLine["code"]) : null;
          }
        }
        update({ cases: data.cases.map((item) => (item.id === caseId ? next : item)) });
        setRuling(null);
        if (follow) setBooking({ caseId, code: follow });
        notify(
          kind === "award"
            ? `${file.caseNumber} closed with an award from ${file.milestone.replaceAll("_", " ")}.`
            : follow
              ? `Interim order sent. ${file.caseNumber} can now be listed for the next hearing.`
              : `Interim order sent on ${file.caseNumber}.`,
        );
      },
      removeUpload(caseId, uploadId) {
        patchCase(caseId, (file) => {
          const gone = file.files?.find((item) => item.id === uploadId);
          return {
            ...file,
            files: (file.files ?? []).filter((item) => item.id !== uploadId),
            activity: gone ? [{ when: "Just now", at: new Date().toISOString(), text: `File removed: ${gone.name}` }, ...file.activity] : file.activity,
          };
        });
      },
      toast,
      jobs,
      focus,
      doc,
      importing,
      podding,
      setFocus,
      notify,
      advanceAll() {
        let moved = 0;
        const cases = data.cases.map((file) => {
          if (!visibleIds.has(file.id)) return file;
          if (sheetFor(file)) {
            const stepped = shiftOnSheet(file, 1);
            if (!stepped) return file;
            moved += 1;
            return stepped;
          }
          const stepped = advanceCase(file, data.flow, staff, { cases: data.cases, dataset: prefs.dataset });
          if (!stepped) return file;
          moved += 1;
          return stepped;
        });
        update({ cases });
        notify(moved ? `Moved ${plural(moved, "case")} to the next stage.` : "No open case can move further.");
      },
      advanceOne(id) {
        const file = data.cases.find((item) => item.id === id);
        if (sheetFor(file)) {
          const stepped = file ? shiftOnSheet(file, 1) : null;
          if (!stepped) return notify("This case is at the last stage of this bank.");
          update({ cases: data.cases.map((item) => (item.id === id ? stepped : item)) });
          notify(`${stepped.caseNumber} moved to ${stageWord(stepped)}.`);
          return;
        }
        if (file && !file.locked && file.milestone.startsWith("hearing")) {
          setRuling({ caseId: file.id });
          return;
        }
        const stepped = file ? advanceCase(file, data.flow, staff, { cases: data.cases, dataset: prefs.dataset }) : null;
        if (!stepped) return notify("This case is locked at its final stage.");
        update({ cases: data.cases.map((item) => (item.id === id ? stepped : item)) });
        notify(`${stepped.caseNumber} moved to the next stage.`);
        if (stepped.milestone.startsWith("hearing")) setBooking({ caseId: stepped.id, code: stepped.milestone as HearingLine["code"] });
      },
      rewindOne(id) {
        const file = data.cases.find((item) => item.id === id);
        if (sheetFor(file)) {
          const stepped = file ? shiftOnSheet(file, -1) : null;
          if (!stepped) return notify("This case is already at the first stage.");
          update({ cases: data.cases.map((item) => (item.id === id ? stepped : item)) });
          notify(`${stepped.caseNumber} moved back to ${stageWord(stepped)}.`);
          return;
        }
        const stepped = file ? rewindCase(file) : null;
        if (!stepped) return notify("This case is already at the first stage.");
        update({ cases: data.cases.map((item) => (item.id === id ? stepped : item)) });
        notify(`${stepped.caseNumber} moved back. Records for the stage it left were cleared.`);
      },
      markPod() {
        let marked = 0;
        const cases = data.cases.map((file) => {
          const stepped = visibleIds.has(file.id) ? markCasePod(file, data.flow) : null;
          if (!stepped) return file;
          marked += 1;
          return stepped;
        });
        update({ cases });
        notify(marked ? `Delivery confirmed on ${plural(marked, "case")}. Postal charges raised.` : "Nothing is waiting on delivery.");
      },
      markOne(id) {
        const file = data.cases.find((item) => item.id === id);
        const stepped = file ? markCasePod(file, data.flow) : null;
        if (!stepped) return notify("No pending delivery on this case.");
        update({ cases: data.cases.map((item) => (item.id === id ? stepped : item)) });
        notify("Delivery confirmed. A postal charge was raised.");
      },
      advanceMany(ids) {
        const wanted = new Set(ids);
        let moved = 0;
        const cases = data.cases.map((file) => {
          if (!wanted.has(file.id)) return file;
          if (sheetFor(file)) {
            const stepped = shiftOnSheet(file, 1);
            if (!stepped) return file;
            moved += 1;
            return stepped;
          }
          const stepped = advanceCase(file, data.flow, staff, { cases: data.cases, dataset: prefs.dataset });
          if (!stepped) return file;
          moved += 1;
          return stepped;
        });
        update({ cases });
        notify(moved ? `Moved ${plural(moved, "case")} to the next stage.` : "None of the selected cases can move further.");
      },
      markMany(ids) {
        const wanted = new Set(ids);
        let marked = 0;
        const cases = data.cases.map((file) => {
          const stepped = wanted.has(file.id) ? markCasePod(file, data.flow) : null;
          if (!stepped) return file;
          marked += 1;
          return stepped;
        });
        update({ cases });
        notify(marked ? `Delivery confirmed on ${plural(marked, "case")}.` : "None of the selected cases is waiting on delivery.");
      },
      duplicateCases(ids) {
        let next = Math.max(...data.cases.map((file) => Number(file.id) || 0)) + 1;
        const copies = data.cases
          .filter((file) => ids.includes(file.id))
          .map((file) => {
            const id = String(next++);
            return { ...file, id, caseNumber: `SLH/2026/${id}`, loanNumber: `${file.loanNumber}-C`, updated: "Just now" };
          });
        update({ cases: [...copies, ...data.cases] });
        notify(`Duplicated ${plural(copies.length, "case")}.`);
      },
      removeCases(ids) {
        const wanted = new Set(ids);
        update({ cases: data.cases.filter((file) => !wanted.has(file.id)) });
        notify(`Deleted ${plural(ids.length, "case")}.`);
      },
      runDemo() {
        const target = visible.find((file) => !file.locked);
        if (!target) return notify("Every case is already at its final stage.");
        pulse();
        update({ cases: data.cases.map((file) => (file.id === target.id ? simulateToAward(file, data.flow, staff, { cases: data.cases, dataset: prefs.dataset }) : file)) });
        notify(`Flow demo walked ${target.caseNumber} to Award.`);
      },
      openImport: () => setImporting(true),
      closeImport: () => setImporting(false),
      openPod: () => setPodding(true),
      closePod: () => setPodding(false),
      importCases(rows) {
        const batch = `B-2026-${String(16 + data.serial).padStart(3, "0")}`;
        const known = new Set(data.cases.map((file) => file.loanNumber));
        const added: CaseFile[] = [];
        let refreshed = 0;
        let serial = data.serial * 100;
        for (const row of rows) {
          if (known.has(row.loanNumber)) {
            refreshed += 1;
            continue;
          }
          serial += 1;
          added.push({ ...caseFromRow(row, batch, serial), tenantId: tenant?.id || "" });
          known.add(row.loanNumber);
        }
        update({ cases: [...added, ...data.cases], serial: data.serial + 1 });
        pulse();
        notify(`Batch ${batch}: ${plural(added.length, "new case")}${refreshed ? `, ${refreshed} already on file` : ""}.`);
        return batch;
      },
      importPod(loans) {
        const wanted = new Set(loans);
        let marked = 0;
        const cases = data.cases.map((file) => {
          if (!wanted.has(file.loanNumber)) return file;
          const stepped = markCasePod(file, data.flow);
          if (!stepped) return file;
          marked += 1;
          return stepped;
        });
        update({ cases });
        notify(`Delivery status imported. ${plural(marked, "case")} updated.`);
        return marked;
      },
      importDocumentPod(rows) {
        const result = applyDocumentPod(data.cases, rows, data.flow);
        if (result.lines) update({ cases: result.cases });
        const skip = result.skipped.length ? ` ${result.skipped.length} skipped.` : "";
        notify(result.lines ? `POD updated on ${plural(result.lines, "document")}.${skip}` : `No documents changed.${skip}`);
        return result;
      },
      openDoc: setDoc,
      closeDoc: () => setDoc(null),
      saveUser(user) {
        if (!isPlatformRole(viewer?.role) && user.role === "super_admin") {
          notify("Only a super admin can create another super admin.");
          return;
        }
        const belongs = user.role === "super_admin" || user.role === "admin" ? "" : tenant?.id || (isPlatformRole(viewer?.role) ? user.tenantId || "" : scope?.tenantId || "");
        if (user.role !== "super_admin" && user.role !== "admin" && !belongs) {
          notify("Open a tenant before adding its users.");
          return;
        }
        const next = { ...user, tenantId: belongs };
        const exists = data.users.some((item) => item.id === next.id);
        update({ users: exists ? data.users.map((item) => (item.id === next.id ? next : item)) : [next, ...data.users] });
        notify(exists ? `${next.name} updated.` : `${next.name} created.`);
      },
      saveTemplate(template) {
        const exists = data.templates.some((item) => item.id === template.id);
        update({
          templates: exists ? data.templates.map((item) => (item.id === template.id ? template : item)) : [...data.templates, template],
        });
        notify(`Template “${template.name}” saved.`);
      },
      removeTemplate(id) {
        update({ templates: data.templates.filter((item) => item.id !== id) });
        notify("Template removed.");
      },
      saveMaster(key, row) {
        const list = data.masters[key];
        const exists = list.some((item) => item.id === row.id);
        update({ masters: { ...data.masters, [key]: exists ? list.map((item) => (item.id === row.id ? row : item)) : [...list, row] } });
      },
      removeMaster(key, id) {
        update({ masters: { ...data.masters, [key]: data.masters[key].filter((item) => item.id !== id) } });
        notify("Record removed.");
      },
      saveRoleMenus(role, menus) {
        const next = { ...data.roleMenus };
        if (!menus) delete next[role];
        else next[role] = MENU_KEYS.filter((key) => menus.includes(key));
        update({ roleMenus: next });
        notify(menus ? "Role menus saved." : "Role menus restored.");
      },
      saveStage(stage) {
        if (lockWorkflow()) return;
        const flow = data.flow.map((item) => (item.code === stage.code ? stage : item));
        const processes = (data.processes ?? SEED_PROCESSES).map((process) =>
          process.id === "odr"
            ? { ...process, steps: process.steps.map((step) => (step.id === stage.code ? { ...step, name: stage.name, days: stage.slaDays } : step)) }
            : process,
        );
        update({ flow, processes });
      },
      saveProcesses(incoming) {
        if (lockWorkflow()) return;
        const visible = new Set(processes.map((item) => item.id));
        const stamped = incoming.map((item) => (scoped && !item.tenantId ? { ...item, tenantId } : item));
        const merged = scoped ? [...data.processes.filter((item) => !visible.has(item.id)), ...stamped] : stamped;
        const odr = merged.find((item) => item.id === "odr");
        const flow = odr
          ? data.flow.map((stage) => {
              const step = odr.steps.find((item) => item.id === stage.code);
              return step && isMilestoneStep(step.id) ? { ...stage, name: step.name || stage.name, slaDays: Math.max(0, step.days) } : stage;
            })
          : data.flow;
        update({ processes: merged, flow });
      },
      resetDemo() {
        applySample(prefs.dataset ?? "uae");
        setFocus("all");
        notify("Demo data restored.");
      },
      loadSample(dataset) {
        applySample(dataset);
        setFocus("all");
        notify(dataset === "in" ? "India sample loaded. Amounts are in INR." : "UAE sample loaded. Amounts are in AED.");
      },
      runProcess(processId, options) {
        if (lockWorkflow()) return;
        const list = data.processes?.length ? data.processes : SEED_PROCESSES;
        const processes = options?.extra ? [...list.filter((item) => item.id !== options.extra!.id), options.extra] : list.filter((item) => item.id !== options?.drop);
        const process = processes.find((item) => item.id === processId) ?? processes[0];
        if (!process) return;
        const opened = new Date().toISOString();
        const stamp = process.tenantId || tenant?.id || "";
        const cases = casesForStages(prefs.dataset, process.steps.map((step) => step.id), 24, `B-2026-${process.id.slice(0, 8)}`).map((file) => {
          const step = process.steps.find((item) => item.id === file.stageId);
          const stamped = {
            ...file,
            tenantId: stamp,
            activity: [{ when: "Just now", at: opened, text: `Opened on ${process.track} · ${process.bank} at ${step?.name ?? "stage"}.` }, ...file.activity],
          };
          return process.track === "HDR" ? { ...stamped, lender: process.bank, claimant: process.bank } : stamped;
        });
        const kept = data.cases.filter((file) => (file.tenantId || "") !== stamp);
        const tenants = stamp
          ? data.tenants.map((item) => (item.id === stamp ? { ...item, settings: { ...item.settings, processId: process.id } } : item))
          : data.tenants;
        update({ cases: [...cases, ...kept], processes, tenants, serial: 1, prefs: { ...data.prefs, processId: stamp ? data.prefs.processId : process.id } });
        setFocus("all");
        notify(`${cases.length} cases loaded on ${process.track} · ${process.bank}.`);
      },
      placeCase(caseId, stageId) {
        const process = (data.processes ?? SEED_PROCESSES).find((item) => item.id === prefs.processId);
        const steps = process?.steps ?? [];
        const index = steps.findIndex((step) => step.id === stageId);
        if (index < 0) return;
        const milestone: MilestoneCode = isMilestoneStep(stageId)
          ? (stageId as MilestoneCode)
          : MILESTONES[Math.min(MILESTONES.length - 1, Math.round((index / Math.max(steps.length - 1, 1)) * (MILESTONES.length - 1)))];
        const name = steps[index].name;
        patchCase(caseId, (file) => ({
          ...file,
          stageId,
          milestone,
          locked: index === steps.length - 1,
          activity: [{ when: "Just now", at: new Date().toISOString(), text: `Moved to ${name}.` }, ...file.activity],
          updated: "Just now",
        }));
      },
      patchTenant(id, patch) {
        const mine = data.tenants.find((item) => item.id === id);
        if (!mine) return;
        if (viewer?.role === "tenant_admin" && id !== scope?.tenantId) return;
        if (viewer?.role !== "tenant_admin" && !isPlatformRole(viewer?.role)) return;
        const settings = { ...mine.settings, ...patch.settings };
        if (viewer?.role === "tenant_admin") settings.processId = mine.settings.processId;
        update({
          tenants: data.tenants.map((item) => (item.id === id ? { ...item, name: patch.name?.trim() || item.name, code: patch.code?.trim() || item.code, settings } : item)),
        });
        notify(`${patch.name?.trim() || mine.name} updated.`);
      },
      savePrefs(patch) {
        const owned = ["theme", "logo", "orgName", "fonts", "currency", "dataset", "processId", "menu", "collapsed", "locale"] as const;
        setData((prev) => {
          const person = viewer ? prev.users.find((user) => user.id === viewer.userId || user.email === viewer.email) : undefined;
          const id = activeTenantId(prev.prefs.tenantId, viewer?.role, person?.tenantId);
          const current = id ? prev.tenants.find((item) => item.id === id) : undefined;
          if (!current) {
            const { locale: nextLocale, ...rest } = patch;
            const platformId = prev.prefs.platformId || SITE_ID;
            return {
              ...prev,
              platforms: settlePlatforms(prev.platforms).map((item) => {
                if (item.id !== platformId) return item;
                return {
                  ...item,
                  ...(patch.orgName !== undefined && patch.orgName.trim() ? { name: patch.orgName.trim() } : {}),
                  ...(patch.theme !== undefined ? { theme: patch.theme } : {}),
                  ...(patch.logo !== undefined ? { logo: patch.logo } : {}),
                  ...(patch.fonts !== undefined ? { fonts: patch.fonts } : {}),
                  ...(patch.currency !== undefined ? { currency: patch.currency } : {}),
                  ...(patch.dataset !== undefined ? { dataset: patch.dataset } : {}),
                  ...(nextLocale ? { locale: nextLocale } : {}),
                };
              }),
              prefs: { ...prev.prefs, ...rest },
            };
          }
          const settings = { ...current.settings };
          for (const key of owned) {
            if (viewer?.role === "tenant_admin" && key === "processId") continue;
            if (key in patch) settings[key] = patch[key] as never;
          }
          return {
            ...prev,
            tenants: prev.tenants.map((item) => (item.id === current.id ? { ...item, settings } : item)),
            prefs: {
              ...prev.prefs,
              ...(patch.tenantId !== undefined ? { tenantId: patch.tenantId } : {}),
            },
          };
        });
      },
      openTenant(id) {
        setData((prev) => ({ ...prev, prefs: { ...prev.prefs, tenantId: id } }));
      },
      closeTenant() {
        setData((prev) => ({ ...prev, prefs: { ...prev.prefs, tenantId: "" } }));
      },
      openPlatform(id) {
        setData((prev) => ({ ...prev, prefs: { ...prev.prefs, platformId: id, tenantId: "" } }));
      },
      patchPlatform(id, patch) {
        if (!isPlatformRole(viewer?.role)) return;
        setData((prev) => ({
          ...prev,
          platforms: settlePlatforms(prev.platforms).map((item) => {
            if (patch.live === true && item.id !== id) return { ...item, live: false };
            if (item.id !== id) return item;
            return {
              ...item,
              ...patch,
              name: patch.name?.trim() || item.name,
              nameAr: patch.nameAr?.trim() || item.nameAr,
              fonts: patch.fonts ? { ...item.fonts, ...patch.fonts } : item.fonts,
              site: patch.site ? { ...item.site, ...patch.site } : item.site,
              website: patch.website ?? item.website,
              live: patch.live ?? item.live,
            };
          }),
          prefs: prev.prefs.platformId === id && patch.name?.trim() ? { ...prev.prefs, orgName: patch.name.trim() } : prev.prefs,
        }));
        notify(patch.website ? "Website saved." : patch.live ? "This platform is now the live demo." : "Platform updated.");
      },
      createTenant(input) {
        if (!isPlatformRole(viewer?.role)) {
          notify("Only a super admin can create a tenant.");
          return false;
        }
        const name = input.name.trim();
        const product = input.product.trim() || name;
        const email = input.adminEmail.trim().toLowerCase();
        const code = (input.code.trim() || name).replace(/[^A-Za-z0-9]/g, "").slice(0, 8).toUpperCase();
        if (!name || !product || !/^\S+@\S+\.\S+$/.test(email)) {
          notify("Enter the tenant name, the white-label name, and the tenant admin email.");
          return false;
        }
        if (data.tenants.some((item) => item.name.toLowerCase() === name.toLowerCase())) {
          notify(`${name} is already a tenant.`);
          return false;
        }
        if (data.users.some((item) => item.email.toLowerCase() === email)) {
          notify("That email is already a user.");
          return false;
        }
        const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 12) || Date.now().toString(36);
        const id = data.tenants.some((item) => item.id === `tn-${slug}`) ? `tn-${slug}-${Date.now().toString(36).slice(-3)}` : `tn-${slug}`;
        const template = {
          ...data.prefs,
          theme: input.theme,
          dataset: input.dataset,
          locale: input.locale,
          currency: input.currency ?? (input.dataset === "in" ? "INR" as const : "AED" as const),
          ...(input.fonts ? { fonts: input.fonts } : {}),
          ...(input.menu ? { menu: input.menu } : {}),
          ...(input.collapsed !== undefined ? { collapsed: input.collapsed } : {}),
        };
        const source = data.processes.find((item) => item.track === "HDR") ?? data.processes[0];
        const copied = source ? cloneProcess(source, id, name) : null;
        const settings = { ...settingsFrom(template, product, copied?.id || data.prefs.processId, input.logo), theme: input.theme, locale: input.locale };
        const created: Tenant = { id, name, code: code || id.slice(0, 6).toUpperCase(), active: true, adminEmail: email, platformId: data.prefs.platformId || SITE_ID, settings };
        const admin = {
          id: `u-${id}`,
          name: input.adminName.trim() || `${name} Admin`,
          email,
          phone: "",
          role: "tenant_admin" as const,
          active: true,
          emirates: [],
          branches: [],
          lender: "",
          notes: `Tenant admin for ${name}`,
          tenantId: id,
        };
        const highest = data.cases.reduce((max, file) => Math.max(max, Number(file.id) || 0), 8000);
        const sample = input.sample && copied
          ? casesForStages(input.dataset, copied.steps.map((step) => step.id), 20, `B-${code || "TN"}`).map((file, index) => {
              const nextId = String(highest + 1 + index);
              return { ...file, id: nextId, caseNumber: `${code || "TN"}/2026/${nextId}`, tenantId: id, lender: name, claimant: name };
            })
          : [];
        update({
          tenants: [...data.tenants, created],
          processes: copied ? [...data.processes, copied] : data.processes,
          users: [admin, ...data.users],
          cases: [...sample, ...data.cases],
          prefs: { ...data.prefs, tenantId: id },
        });
        notify(sample.length ? `${product} is ready for ${name}, with ${sample.length} sample cases.` : `${product} is ready for ${name}.`);
        return id;
      },
      importBpmn(xml, fileName) {
        if (lockWorkflow()) return;
        if (xml.length > 1_500_000) {
          notify("That BPMN file is too large to keep in this browser.");
          return;
        }
        try {
          const diagram = parseBpmn(xml, fileName);
          const processes = alignHdrProcesses(data.processes ?? SEED_PROCESSES, diagram) ?? data.processes;
          update({ bpmn: { fileName, xml }, processes });
          const exists = roleReport(diagram).filter((role) => role.status === "exists").length;
          notify(`Workflow imported. ${exists} sign-in roles already exist. HDR stages now follow the diagram.`);
        } catch (error) {
          notify(error instanceof Error ? error.message : "Could not read that BPMN file.");
        }
      },
      clearBpmn() {
        if (lockWorkflow()) return;
        update({ bpmn: null });
        notify("Workflow diagram removed.");
      },
      stepFlow(caseId, flowId) {
        const diagram = readBpmn(data.bpmn);
        if (!diagram) {
          notify("Import a BPMN diagram under Masters, Workflow.");
          return;
        }
        const file = data.cases.find((item) => item.id === caseId);
        if (!file) return;
        const start = diagram.nodes.find((node) => node.kind === "start");
        const current = diagram.nodes.some((node) => node.id === file.flowNodeId) ? file.flowNodeId! : start?.id;
        if (!current) return;
        const edge = flowId ? diagram.edges.find((item) => item.kind === "sequence" && item.id === flowId && item.source === current) : preferredEdge(diagram, current);
        if (!edge) {
          notify("This case is at the end of the workflow.");
          return;
        }
        const leaving = diagram.nodes.find((node) => node.id === current);
        const next = diagram.nodes.find((node) => node.id === edge.target);
        const at = new Date().toISOString();
        patchCase(caseId, (item) => {
          const flowVisited = [...new Set([...(item.flowVisited ?? []), current, edge.target])];
          const issued = issuePapers(leaving ? issueStageDocument(item, leaving) : item, papersForCase(diagram, edge.target, flowVisited));
          return {
            ...issued,
            flowNodeId: edge.target,
            flowVisited,
            activity: [{ when: "Just now", at, text: `Workflow · ${next?.name ?? edge.target}${next ? ` · ${laneTitle(next.lane, next.role)}` : ""}.` }, ...issued.activity],
            updated: "Just now",
          };
        });
      },
      completeStep(caseId, input) {
        const diagram = readBpmn(data.bpmn);
        if (!diagram) {
          notify("Import a BPMN diagram under Masters, Workflow.");
          return;
        }
        const file = data.cases.find((item) => item.id === caseId);
        if (!file) return;
        const start = diagram.nodes.find((node) => node.kind === "start");
        const current = diagram.nodes.some((node) => node.id === file.flowNodeId) ? file.flowNodeId! : start?.id;
        if (!current) return;
        const edge = input.flowId ? diagram.edges.find((item) => item.kind === "sequence" && item.id === input.flowId && item.source === current) : preferredEdge(diagram, current);
        if (!edge) {
          notify("This case is at the end of the workflow.");
          return;
        }
        const visited = [current, edge.target];
        let target = edge.target;
        const landed = diagram.nodes.find((node) => node.id === target);
        if (landed?.kind === "gateway") {
          const outs = sequenceFrom(diagram, target);
          const picked = input.choice === "no"
            ? outs.find((item) => choiceWord(item.name).word === "no")
              ?? outs.find((item) => /return|re-serve|correction|reject/i.test(item.name))
              ?? preferredEdge(diagram, target)
            : input.choice === "yes"
              ? outs.find((item) => choiceWord(item.name).word === "yes") ?? preferredEdge(diagram, target)
              : preferredEdge(diagram, target);
          if (picked) {
            visited.push(picked.target);
            target = picked.target;
          }
        }
        const leaving = diagram.nodes.find((node) => node.id === current);
        const next = diagram.nodes.find((node) => node.id === target);
        const at = new Date().toISOString();
        const log = input.log.trim() || `Workflow · ${plainName(next?.name ?? target)}.`;
        patchCase(caseId, (item) => {
          const flowVisited = [...new Set([...(item.flowVisited ?? []), ...visited])];
          const issued = issuePapers(leaving ? issueStageDocument(item, leaving) : item, papersForCase(diagram, target, flowVisited));
          return {
            ...issued,
            flowNodeId: target,
            flowVisited,
            activity: [{ when: "Just now", at, text: log }, ...issued.activity],
            updated: "Just now",
          };
        });
      },
      coverFlow(caseId) {
        const diagram = readBpmn(data.bpmn);
        if (!diagram) {
          notify("Import a BPMN diagram under Masters, Workflow.");
          return;
        }
        const tour = coverageTour(diagram);
        const award = diagram.nodes.find((node) => node.id === "End_Award") ?? [...diagram.nodes].reverse().find((node) => node.kind === "end");
        const parked = award && tour.includes(award.id) ? award.id : tour[tour.length - 1];
        if (!parked) return;
        const at = new Date().toISOString();
        patchCase(caseId, (item) => {
          const flowVisited = [...new Set(tour)];
          const issued = issuePapers(item, papersForCase(diagram, parked, flowVisited));
          return {
            ...issued,
            flowNodeId: parked,
            flowVisited,
            activity: [{ when: "Just now", at, text: "Workflow coverage run. Every branch was entered and the waits were skipped." }, ...issued.activity],
            updated: "Just now",
          };
        });
        notify("Every workflow step is marked. The case sits on the award end.");
      },
      stepBack(caseId) {
        const diagram = readBpmn(data.bpmn);
        if (!diagram) {
          notify("Import a BPMN diagram under Masters, Workflow.");
          return;
        }
        const file = data.cases.find((item) => item.id === caseId);
        if (!file) return;
        const start = diagram.nodes.find((node) => node.kind === "start");
        const current = diagram.nodes.some((node) => node.id === file.flowNodeId) ? file.flowNodeId : start?.id;
        if (!current || current === start?.id) {
          notify("This case is already at the first stage.");
          return;
        }
        const incoming = new Set(diagram.edges.filter((edge) => edge.kind === "sequence" && edge.target === current).map((edge) => edge.source));
        const prior = [...(file.flowVisited ?? [])].reverse().find((id) => id !== current && incoming.has(id))
          ?? [...(file.flowVisited ?? [])].reverse().find((id) => id !== current);
        if (!prior) {
          notify("This case is already at the first stage.");
          return;
        }
        const next = diagram.nodes.find((node) => node.id === prior);
        const at = new Date().toISOString();
        patchCase(caseId, (item) => ({
          ...item,
          flowNodeId: prior,
          flowVisited: (item.flowVisited ?? []).filter((id) => id !== current),
          activity: [{ when: "Just now", at, text: `Workflow moved back to ${plainName(next?.name ?? prior)}.` }, ...item.activity],
          updated: "Just now",
        }));
      },
    };
    if (!LIVE) return built;

    /* Real data: these actions go to Sulhe, which saves them and returns the changed cases. */
    const merge = (reply: ActReply) => {
      if (!reply.ok) {
        notify(reply.error ?? "Could not save. Please try again.");
        return;
      }
      if (reply.cases.length) {
        const fresh = new Map(reply.cases.map((c) => [c.id, toCaseFile(c, tenantIdOf(c.lender), PAID)]));
        setData((prev) => ({ ...prev, cases: prev.cases.map((file) => fresh.get(file.id) ?? file) }));
      }
      if (reply.tell) notify(reply.tell);
    };
    const run = (name: string, body: Record<string, unknown>) => void act(name, body).then(merge);
    const openHearing = (caseId: string) => data.cases.find((file) => file.id === caseId)?.hearings.find((line) => line.booked && line.outcome !== "Heard");
    const rule = (caseId: string, kind: "interim" | "award", body: string) => {
      if (kind === "award") return run("sign", { id: caseId, note: body });
      const line = openHearing(caseId);
      if (!line) return notify("Book the hearing first.");
      run("held", { id: caseId, n: Number(line.code.split("_")[1]), title: "Interim order", note: body });
    };
    const wired: Partial<RegistryApi> = {
      refreshCase: refreshLive,
      openDoc(request) {
        if (DEMO) return setDoc(request); // a sample, marked as one, made in the browser
        const url = paperUrl(request.caseId, request.kind, request.code);
        if (!url) return notify("This document is not connected to the live registry yet.");
        window.open(url, "_blank", "noopener");
      },
      can: (action) => ["advance", "mail"].includes(action) && built.can(action),
      advanceOne: (id) => run("move", { ids: [id] }),
      advanceMany: (ids) => (ids.length ? run("move", { ids }) : undefined),
      assignStaff(caseId, patch) {
        if (patch.caseManager !== undefined) run("assign", { id: caseId, caseManager: patch.caseManager });
        if (patch.arbitrator !== undefined) run("assign", { id: caseId, arbitrator: patch.arbitrator });
      },
      scheduleHearing(caseId, code, when) {
        const at = parseWhen(when);
        if (!at) return notify("Choose a date and time.");
        run("book", { id: caseId, n: Number(code.split("_")[1]), date: isoDay(at), slot: slotOf(at) });
      },
      postToCase(caseId, text, files, note) {
        if (files.length) notify("Attachments are not sent yet. The message is saved without them.");
        run("say", { id: caseId, text, kind: note ? "note" : "mail" });
      },
      logActivity: (caseId, text) => run("say", { id: caseId, text, kind: "note" }),
      issueRuling: rule,
      finishHearing: rule,
    };
    // not connected to Sulhe yet: say so, rather than change data that would be gone on the next load
    const notYet = () => notify("This is not connected to the live registry yet.");
    const blocked = {
      createChat: () => (notYet(), ""), appointFromNotice: () => (notYet(), "closed" as const), importCases: () => (notYet(), ""), importPod: () => (notYet(), 0), mergeInbox: () => (notYet(), 0),
      addChatMembers: notYet, removeChatMember: notYet, saveTranscript: notYet, followCase: notYet, scheduleActivity: notYet, finishActivity: notYet, rescheduleActivity: notYet, cancelActivity: notYet,
      saveMailConfig: notYet, addUpload: notYet, removeUpload: notYet, advanceAll: notYet, rewindOne: notYet, markPod: notYet, markOne: notYet, markMany: notYet,
      duplicateCases: notYet, removeCases: notYet, runDemo: notYet, openImport: notYet, openPod: notYet, saveUser: notYet, saveTemplate: notYet, removeTemplate: notYet, saveMaster: notYet, removeMaster: notYet,
      saveRoleMenus: notYet, saveStage: notYet, saveProcesses: notYet, resetDemo: notYet, loadSample: notYet, runProcess: notYet, placeCase: notYet, patchTenant: notYet, patchPlatform: notYet, createTenant: notYet,
      importBpmn: notYet, clearBpmn: notYet, stepFlow: notYet, completeStep: notYet, coverFlow: notYet, stepBack: notYet,
      importDocumentPod: () => (notYet(), { cases: [], updated: 0, lines: 0, skipped: [] }),
    } satisfies Partial<Record<keyof RegistryApi, unknown>>;
    // demo items (mail, chat) work in memory only; real ones stay closed until they are connected
    const demo = {
      sendChat: (threadId: string, text: string, files: ChatFile[]) => (isDemoId(threadId) ? built.sendChat(threadId, text, files) : notYet()),
      updateMail: (ids: string[], patch: Partial<MailMessage>) => built.updateMail(ids.filter(isDemoId), patch),
      purgeMail: (ids: string[]) => built.purgeMail(ids.filter(isDemoId)),
      addMail: (message: MailMessage) => (message.status === "simulated" ? built.addMail({ ...message, id: isDemoId(message.id) ? message.id : `demo-${message.id}` }) : notYet()),
    } satisfies Partial<RegistryApi>;
    const out = { ...built, ...blocked, ...demo, ...wired } as RegistryApi;
    return out;
  }, [data, toast, jobs, focus, doc, importing, podding, notify, pulse, viewer, rawSession, compose, booking, ruling, tasking, refreshLive]);

  return <RegistryContext.Provider value={api}>{children}</RegistryContext.Provider>;
}

export function useRegistry() {
  const value = useContext(RegistryContext);
  if (!value) throw new Error("Registry is only available inside the workspace.");
  return value;
}
