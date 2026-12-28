"use client";

import { isoDay, LIVE, shown } from "@/lib/live-desk";
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Award as AwardIcon,
  Banknote,
  Briefcase,
  CalendarClock,
  CalendarPlus,
  ChevronDown,
  Check,
  CircleCheck,
  CircleDashed,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Flag,
  FolderLock,
  Gavel,
  Hourglass,
  Landmark,
  Layers,
  ListTodo,
  Workflow,
  Lock,
  Paperclip,
  Mail,
  MailCheck,
  MailOpen,
  MapPin,
  Maximize2,
  PackageCheck,
  PackageX,
  Play,
  QrCode,
  Receipt,
  RefreshCw,
  Scale,
  Search,
  Trash2,
  Truck,
  Upload,
  UserCog,
  X,
  Users,
  Video,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { CaseWorkflow, pendingPerson } from "@/components/admin/bpmn-view";
import { RoleMark } from "@/components/admin/role-mark";
import { MonthCalendar, type CalEvent } from "@/components/admin/calendar";
import { CaseChatter } from "@/components/admin/chatter";
import { JoinMenu } from "@/components/admin/join";
import { CaseFiles } from "@/components/admin/files";
import { useFlowConfirm, usePdf } from "@/components/admin/kit";
import { caseDocuments } from "@/components/admin/mail";
import { Shell } from "@/components/admin/Shell";
import { useRegistry, type DocRequest } from "@/components/admin/store";
import { DataView, type Column, type FilterDef, type GroupDef, type Measure } from "@/components/admin/dataview";
import { isMilestoneStep, stepShort, type ProcessStep } from "@/data/processes";
import { geoLabel, MILESTONES, milestoneName, reached, type CaseFile, type Charge, type HearingLine, type MilestoneCode, type NoticeLine, type UploadCategory } from "@/data/registry";
import { localDay } from "@/data/chat";
import { categoryName, choiceWord, flowStages, papersForCase, parseBpmn, PHASE_RULES, plainName, sequenceFrom, stageDocument, stageFocus, stageLabel, stepPhase, type BpmnNode, type PaperSet } from "@/lib/bpmn";
import { MAX_FILE, putBlob } from "@/lib/blobs";
import { localePath, type Locale } from "@/lib/paths";
import { parseWhen, workingDays } from "@/lib/slots";
import { money as formatMoney } from "@/lib/currency";
import { documentNo } from "@/lib/docno";

/** The day on the "Hearings today" tile. The sample data is set on 24 November. */
const todayShown = () => (LIVE ? shown(isoDay(new Date())) : "24 Nov 2026");

function tx(locale: Locale, en: string, ar: string) {
  return locale === "ar" ? ar : en;
}

type Pod = "na" | "pending" | "done" | "returned";

export const stageColor: Record<MilestoneCode, string> = {
  commencement: "#64748b",
  notice_1: "#0284c7",
  notice_2: "#0369a1",
  notice_3: "#1d4ed8",
  hearing_1: "#7c3aed",
  hearing_2: "#6d28d9",
  hearing_3: "#4c1d95",
  award: "#0f766e",
};

export const stageIcon: Record<MilestoneCode, LucideIcon> = {
  commencement: Flag,
  notice_1: Mail,
  notice_2: MailOpen,
  notice_3: MailCheck,
  hearing_1: CalendarClock,
  hearing_2: Video,
  hearing_3: Gavel,
  award: AwardIcon,
};

const themeStops = [
  "var(--bar)",
  "var(--accent)",
  "color-mix(in srgb, var(--accent) 62%, var(--bar))",
  "color-mix(in srgb, var(--bar) 42%, var(--accent))",
  "color-mix(in srgb, var(--accent) 78%, white)",
  "color-mix(in srgb, var(--bar) 28%, var(--accent))",
];

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function Avatar({ name, title }: { name: string; title?: string }) {
  if (!name)
    return (
      <span className="ui-avatar empty" title={title}>
        —
      </span>
    );
  return (
    <span className="ui-avatar" title={title ? `${title}: ${name}` : name}>
      {initials(name)}
    </span>
  );
}

function StagePill({ code, locale, label, title }: { code: MilestoneCode; locale: Locale; label?: string; title?: string }) {
  const Icon = stageIcon[code];
  const text = label || milestoneName[locale][code];
  return (
    <span className="ui-stage" style={{ ["--c" as string]: stageColor[code] }} title={title || text}>
      <Icon size={12} strokeWidth={2.2} />
      <em>{text}</em>
    </span>
  );
}

function runningSteps(processes: { id: string; steps: ProcessStep[] }[] | undefined, processId: string) {
  return processes?.find((item) => item.id === processId)?.steps ?? [];
}

function fileStageId(file: CaseFile) {
  return file.stageId || file.milestone;
}

const PHASE_MARK: Record<string, MilestoneCode> = {
  filing: "commencement",
  notice: "notice_1",
  commence: "notice_2",
  appoint: "notice_3",
  hearing: "hearing_1",
  award: "award",
};

const MILESTONE_PHASE: Record<MilestoneCode, string> = {
  commencement: "filing",
  notice_1: "notice",
  notice_2: "commence",
  notice_3: "appoint",
  hearing_1: "hearing",
  hearing_2: "hearing",
  hearing_3: "hearing",
  award: "award",
};

function pipelinePhases(
  stages: { id: string; label: string; title: string }[],
  files: CaseFile[],
  locale: Locale,
) {
  type Bucket = { id: string; label: string; color: string; count: number; steps: { id: string; label: string; title: string; count: number }[] };
  const groups = new Map<string, Bucket>();
  PHASE_RULES.forEach((rule, index) => {
    groups.set(rule.id, {
      id: rule.id,
      label: locale === "ar" ? rule.ar : rule.en,
      color: themeStops[index % themeStops.length],
      count: 0,
      steps: [],
    });
  });
  let last = PHASE_RULES[0].id;
  const stagePhase = new Map<string, string>();
  for (const stage of stages) {
    const marked = (MILESTONES as readonly string[]).includes(stage.id) ? MILESTONE_PHASE[stage.id as MilestoneCode] : "";
    const rule = marked ? PHASE_RULES.find((item) => item.id === marked) : stepPhase(stage.title) ?? stepPhase(stage.label);
    const id = rule?.id ?? last;
    if (rule) last = rule.id;
    stagePhase.set(stage.id, id);
  }
  const placed = new Set<string>();
  const add = (phaseId: string, stepId: string, label: string, title: string) => {
    const group = groups.get(phaseId) ?? groups.get(PHASE_RULES[0].id)!;
    group.count += 1;
    const step = group.steps.find((item) => item.id === stepId);
    if (step) step.count += 1;
    else group.steps.push({ id: stepId, label, title, count: 1 });
  };
  for (const file of files) {
    const key = fileStageId(file);
    const phaseId = stagePhase.get(key);
    if (!phaseId) continue;
    const stage = stages.find((item) => item.id === key);
    if (!stage) continue;
    placed.add(file.id);
    add(phaseId, stage.id, stage.label, stage.title);
  }
  for (const file of files) {
    if (placed.has(file.id)) continue;
    const phaseId = MILESTONE_PHASE[file.milestone] ?? PHASE_RULES[0].id;
    const label = milestoneName[locale][file.milestone];
    add(phaseId, file.milestone, label, label);
  }
  return PHASE_RULES.map((rule) => groups.get(rule.id)!);
}

function shellCode(index: number, total: number): MilestoneCode {
  if (total <= 1) return "commencement";
  const at = Math.round((index / (total - 1)) * (MILESTONES.length - 1));
  return MILESTONES[Math.min(MILESTONES.length - 1, Math.max(0, at))];
}

function podOf(file: CaseFile): Pod {
  const lines = [...file.notices, ...file.hearings, ...file.awards];
  if (lines.some((line) => line.pod === "pending")) return "pending";
  if (lines.some((line) => line.pod === "returned")) return "returned";
  if (lines.some((line) => line.pod === "done")) return "done";
  return "na";
}

function podPending(file: CaseFile) {
  return podOf(file) === "pending";
}

function mix(rows: { label: string; value: number }[], colors: string[]) {
  const total = rows.reduce((sum, row) => sum + row.value, 0) || 1;
  let cursor = 0;
  const parts = rows.filter((row) => row.value > 0);
  const gradient = parts
    .map((row, index) => {
      const start = (cursor / total) * 100;
      cursor += row.value;
      return `${colors[index % colors.length]} ${start}% ${(cursor / total) * 100}%`;
    })
    .join(", ");
  return { total, parts, gradient };
}

function Donut({ rows, colors }: { rows: { label: string; value: number }[]; colors: string[] }) {
  const chart = mix(rows, colors);
  return (
    <div className="dk-pie-wrap">
      <div className="dk-pie" style={{ background: chart.gradient ? `conic-gradient(${chart.gradient})` : "#e2e8f0" }} />
      <ul>
        {chart.parts.map((row, index) => (
          <li key={row.label}>
            <i style={{ background: colors[index % colors.length] }} />
            <span>{row.label}</span>
            <b>{Math.round((row.value / chart.total) * 100)}%</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

function countBy(files: CaseFile[], pick: (file: CaseFile) => string) {
  const map = new Map<string, number>();
  for (const file of files) {
    const key = pick(file);
    if (!key) continue;
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return [...map.entries()].map(([label, value]) => ({ label, value }));
}

function Fold({ icon: Icon, title, children, initial = true }: { icon: LucideIcon; title: string; children: ReactNode; initial?: boolean }) {
  const [open, setOpen] = useState(initial);
  return (
    <section className="cf-block" data-open={open}>
      <h2>
        <button type="button" className="cf-fold" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
          <Icon size={14} />
          <span>{title}</span>
          <ChevronDown size={15} />
        </button>
      </h2>
      {open ? children : null}
    </section>
  );
}

function CaseLink({ file, locale }: { file: CaseFile; locale: Locale }) {
  return (
    <Link href={localePath(locale, `/workspace/matters/${file.id}`)} className="ui-ref">
      {file.caseNumber}
    </Link>
  );
}

/** Opens the record itself. The row number is the notice, hearing, or bill, not the case. */
function RecordNo({ value, onOpen }: { value: string; onOpen: () => void }) {
  return (
    <button type="button" className="ui-ref" onClick={onOpen}>
      {value}
    </button>
  );
}

const noticeNo = (cases: CaseFile[], fileId: string, code: string) => documentNo(cases, fileId, "notice", code);
const hearingNo = (cases: CaseFile[], fileId: string, code: string) => documentNo(cases, fileId, "hearing", code);
const awardNo = (cases: CaseFile[], fileId: string) => documentNo(cases, fileId, "award", "award");
const billNo = (fileId: string, index: number) => `BILL/2026/${fileId}-${String(index + 1).padStart(2, "0")}`;

export function DashboardScreen({ locale }: { locale: Locale }) {
  const router = useRouter();
  const registry = useRegistry();
  const [query, setQuery] = useState("");
  const [openPhase, setOpenPhase] = useState<string | null>(null);
  const { askConfirm, dialog } = useFlowConfirm();
  const files = registry.cases;
  const names = milestoneName[locale];
  const steps = runningSteps(registry.processes, registry.prefs.processId);
  const pipeline = steps.length
    ? steps.map((step, index) => ({
        id: step.id,
        label: step.name.length > 18 ? stepShort(step, index, registry.prefs.processId) : step.name,
        title: step.name,
        code: (isMilestoneStep(step.id) ? step.id : "commencement") as MilestoneCode,
      }))
    : MILESTONES.map((code) => ({ id: code, label: names[code], title: names[code], code }));

  const stats = useMemo(() => {
    const charges = files.flatMap((file) => file.charges);
    const sum = (status: Charge["status"]) => charges.filter((charge) => charge.status === status).reduce((total, charge) => total + charge.amount, 0);
    const pending = files.flatMap((file) => {
      const rows: { file: CaseFile; label: string }[] = [];
      for (const line of file.notices) if (line.pod === "pending") rows.push({ file, label: names[line.code] });
      for (const line of file.hearings) if (line.pod === "pending") rows.push({ file, label: names[line.code] });
      for (const line of file.awards) if (line.pod === "pending") rows.push({ file, label: names.award });
      return rows;
    });
    const delivered = files.flatMap((file) => {
      const rows: { file: CaseFile; label: string }[] = [];
      if (file.notices[0]?.pod === "done") rows.push({ file, label: names.notice_1 });
      if (file.hearings[0]?.pod === "done") rows.push({ file, label: names.hearing_1 });
      if (file.awards[0]?.pod === "done") rows.push({ file, label: names.award });
      return rows;
    });
    return {
      batches: new Set(files.map((file) => file.batch)).size,
      managers: new Set(files.map((file) => file.caseManager).filter(Boolean)).size,
      arbitrators: new Set(files.map((file) => file.arbitrator).filter(Boolean)).size,
      pending,
      delivered,
      unbilled: sum("unbilled"),
      invoiced: sum("invoiced"),
      paid: sum("paid"),
      unbilledCount: charges.filter((charge) => charge.status === "unbilled").length,
      paidCount: charges.filter((charge) => charge.status === "paid").length,
      invoicedCount: charges.filter((charge) => charge.status === "invoiced").length,
      hearingsToday: files.reduce(
        (total, file) => total + file.hearings.filter((line) => (LIVE ? Boolean(line.booked) && line.when.startsWith(`${todayShown()},`) : reached(file, line.code) && line.when.startsWith("24 Nov") && line.outcome === "Listed")).length,
        0,
      ),
      movable: files.filter((file) => !file.locked).length,
    };
  }, [files, names]);

  const monthEvents = useMemo(() => {
    const events: CalEvent[] = [];
    for (const file of files) {
      for (const line of file.hearings) {
        if (!sittingReady(line)) continue;
        const start = parseWhen(line.when);
        if (!start) continue;
        events.push({
          id: `h-${file.id}-${line.code}`,
          day: localDay(0, start),
          time: `${String(start.getHours()).padStart(2, "0")}:${String(start.getMinutes()).padStart(2, "0")}`,
          title: file.customer,
          detail: `${names[line.code]} · ${line.mode}`,
          kind: "hearing",
          href: localePath(locale, `/workspace/hearings/${file.id}/${line.code}`),
        });
      }
    }
    for (const task of registry.activities) {
      const file = files.find((item) => item.id === task.caseId);
      if (!file) continue;
      events.push({
        id: task.id,
        day: task.due,
        title: task.summary,
        detail: file.customer,
        kind: "task",
        href: localePath(locale, `/workspace/matters/${file.id}`),
      });
    }
    return events;
  }, [files, names, registry.activities, locale]);

  const needle = query.trim().toLowerCase();
  const shown = files.filter(
    (file) => !needle || [file.caseNumber, file.loanNumber, file.customer, file.location, file.batch].join(" ").toLowerCase().includes(needle),
  );

  const kpis: { label: string; value: string; hint: string; href: string; icon: LucideIcon; tone: string; live?: boolean }[] = [
    {
      label: tx(locale, "Total cases", "كل القضايا"),
      value: String(files.length),
      hint: tx(locale, "Open registry", "القلم الحالي"),
      href: "/workspace/matters",
      icon: Briefcase,
      tone: "var(--accent)",
    },
    {
      label: tx(locale, "Total batches", "الدفعات"),
      value: String(stats.batches),
      hint: tx(locale, "Distinct imports", "دفعات الاستيراد"),
      href: "/workspace/matters",
      icon: Layers,
      tone: "var(--bar)",
    },
    {
      label: tx(locale, "Case managers", "مديرو القضايا"),
      value: String(stats.managers),
      hint: tx(locale, "Active operational users", "مستخدمون تشغيليون"),
      href: "/workspace/users",
      icon: UserCog,
      tone: "color-mix(in srgb, var(--accent) 70%, var(--bar))",
    },
    {
      label: tx(locale, "Arbitrators", "المحكمون"),
      value: String(stats.arbitrators),
      hint: tx(locale, "Active panel", "الهيئة النشطة"),
      href: "/workspace/users",
      icon: Scale,
      tone: "color-mix(in srgb, var(--bar) 55%, var(--accent))",
    },
    {
      label: tx(locale, "Running jobs", "مهام جارية"),
      value: String(registry.jobs),
      hint: tx(locale, "Queued and in progress", "في الانتظار أو قيد التنفيذ"),
      href: "/workspace",
      icon: Activity,
      tone: "color-mix(in srgb, var(--accent) 45%, var(--bar))",
      live: registry.jobs > 0,
    },
    {
      label: tx(locale, "Awaiting POD", "بانتظار الإثبات"),
      value: String(stats.pending.length),
      hint: tx(locale, "Proof of delivery due", "إثبات التسليم مستحق"),
      href: "/workspace/matters?tab=notices",
      icon: Truck,
      tone: "color-mix(in srgb, var(--accent) 82%, black)",
    },
    {
      label: tx(locale, "Invoices paid", "فواتير مدفوعة"),
      value: formatMoney(stats.paid),
      hint: `${stats.paidCount} ${tx(locale, "invoices", "فواتير")}`,
      href: "/workspace/billing",
      icon: Wallet,
      tone: "var(--accent)",
    },
    {
      label: tx(locale, "Invoices unpaid", "فواتير غير مدفوعة"),
      value: formatMoney(stats.invoiced),
      hint: `${stats.invoicedCount} ${tx(locale, "invoices", "فواتير")}`,
      href: "/workspace/billing",
      icon: Receipt,
      tone: "color-mix(in srgb, var(--bar) 30%, var(--accent))",
    },
    {
      label: tx(locale, "Unbilled charges", "رسوم غير مفوترة"),
      value: formatMoney(stats.unbilled),
      hint: `${stats.unbilledCount} ${tx(locale, "charges", "رسوم")}`,
      href: "/workspace/billing",
      icon: Banknote,
      tone: "color-mix(in srgb, var(--bar) 72%, var(--accent))",
    },
    {
      label: tx(locale, "Hearings today", "جلسات اليوم"),
      value: String(stats.hearingsToday),
      hint: todayShown(),
      href: "/workspace/hearings",
      icon: CalendarClock,
      tone: "color-mix(in srgb, var(--accent) 35%, var(--bar))",
    },
  ];

  return (
    <Shell locale={locale}>
      <div className="dk-page">
        <header className="dk-head">
          <div>
            <h1>{tx(locale, "Admin Dashboard", "لوحة الإدارة")}</h1>
            <p>{tx(locale, "Cases, exposure, and workflow at a glance.", "القضايا والتعرض ومسار العمل في نظرة واحدة.")}</p>
          </div>
          <div className="dk-tools">
            <form
              className="dk-search"
              onSubmit={(event) => {
                event.preventDefault();
                if (shown.length === 1) router.push(localePath(locale, `/workspace/matters/${shown[0].id}`));
                else router.push(localePath(locale, "/workspace/matters"));
              }}
            >
              <Search size={14} />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={tx(locale, "Search loan number…", "ابحث برقم التمويل…")}
                aria-label={tx(locale, "Search loan number", "بحث برقم التمويل")}
              />
            </form>
            {registry.can("advance") ? (
              <button type="button" className="dk-btn" disabled={stats.movable === 0} onClick={() => askConfirm({ title: tx(locale, "Move every open case on?", "نقل كل القضايا المفتوحة؟"), body: tx(locale, `${stats.movable} open cases move to the next stage.`, `تنتقل ${stats.movable} قضايا مفتوحة إلى المرحلة التالية.`), yes: tx(locale, "Move on", "انتقل"), run: registry.advanceAll })}>
                <ArrowRight size={14} /> {tx(locale, "Next stage", "المرحلة التالية")} <em>{stats.movable}</em>
              </button>
            ) : null}
            {registry.can("deliver") ? (
              <button type="button" className="dk-btn" disabled={stats.pending.length === 0} onClick={registry.markPod}>
                <PackageCheck size={14} /> {tx(locale, "Confirm delivery", "تأكيد التسليم")} <em>{stats.pending.length}</em>
              </button>
            ) : null}
            {registry.can("demo") ? (
              <button type="button" className="dk-btn" disabled={stats.movable === 0} onClick={registry.runDemo}>
                <Play size={14} /> {tx(locale, "Flow demo", "عرض المسار")}
              </button>
            ) : null}
            {registry.can("import") ? (
              <>
                <button type="button" className="dk-btn" onClick={registry.openPod}>
                  <Truck size={14} /> {tx(locale, "Upload POD", "رفع إثبات التسليم")}
                </button>
                <button type="button" className="dk-btn solid" onClick={registry.openImport}>
                  <Upload size={14} /> {tx(locale, "Upload batch", "رفع دفعة")}
                </button>
              </>
            ) : null}
          </div>
        </header>

        <div className="dk-kpis">
          {kpis.map((card) => (
            <button
              key={card.label}
              type="button"
              className={`dk-kpi${card.live ? " live" : ""}`}
              style={{ ["--tone" as string]: card.tone }}
              onClick={() => router.push(localePath(locale, card.href))}
            >
              <span className="dk-kpi-icon">
                <card.icon size={17} strokeWidth={2} />
              </span>
              <span className="dk-kpi-text">
                <small>{card.label}</small>
                <b>{card.value}</b>
                <em>{card.hint}</em>
              </span>
            </button>
          ))}
        </div>

        <section className="dk-section">
          <h2>{tx(locale, "Case pipeline", "مسار القضايا")}</h2>
          <div className="dk-phases">
            {pipelinePhases(pipeline, files, locale).map((phase) => (
              <article key={phase.id} className="dk-phase" data-open={openPhase === phase.id} data-empty={phase.count === 0} style={{ ["--c" as string]: phase.color }}>
                <button
                  type="button"
                  className="dk-phase-sum"
                  aria-expanded={openPhase === phase.id}
                  onClick={() => setOpenPhase((current) => (current === phase.id ? null : phase.id))}
                >
                  <b>{phase.count}</b>
                  <span>{phase.label}</span>
                </button>
                <div className="dk-phase-detail">
                  {phase.steps.length ? (
                    <ul>
                      {phase.steps.map((step) => (
                        <li key={step.id}>
                          <button
                            type="button"
                            title={step.title}
                            onClick={() => {
                              registry.setFocus(step.id);
                              router.push(localePath(locale, "/workspace/matters"));
                            }}
                          >
                            <em>{step.label}</em>
                            <strong>{step.count}</strong>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>{tx(locale, "No cases here", "لا قضايا هنا")}</p>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="dk-section">
          <h2>{tx(locale, "Hearings and tasks", "الجلسات والمهام")}</h2>
          <MonthCalendar events={monthEvents} weekStart={workingDays(registry.prefs.dataset)[0]} onAdd={(day) => registry.openTask("", day)} />
        </section>

        <section className="dk-section dk-split">
          <article className="dk-pod" style={{ ["--tone" as string]: "var(--accent)" }}>
            <h3>
              <Hourglass size={14} /> {tx(locale, "POD pending", "إثبات معلّق")}
              <em>{stats.pending.length}</em>
            </h3>
            <ul>
              {stats.pending.slice(0, 6).map((row) => (
                <li key={`${row.file.id}-${row.label}`}>
                  <Link href={localePath(locale, `/workspace/matters/${row.file.id}`)}>{row.file.customer}</Link>
                  <span>{row.label}</span>
                </li>
              ))}
              {stats.pending.length === 0 ? <li>{tx(locale, "Nothing waiting.", "لا شيء بانتظار التسليم.")}</li> : null}
            </ul>
          </article>
          <article className="dk-pod" style={{ ["--tone" as string]: "var(--bar)" }}>
            <h3>
              <PackageCheck size={14} /> {tx(locale, "POD delivered", "تم التسليم")}
              <em>{stats.delivered.length}</em>
            </h3>
            <ul>
              {stats.delivered.slice(0, 6).map((row) => (
                <li key={`${row.file.id}-${row.label}-done`}>
                  <span>{row.file.customer}</span>
                  <span>{row.label}</span>
                </li>
              ))}
            </ul>
          </article>
          <article className="dk-pod" style={{ ["--tone" as string]: "color-mix(in srgb, var(--accent) 60%, var(--bar))" }}>
            <h3>
              <Receipt size={14} /> {tx(locale, "Billing", "الفوترة")}
            </h3>
            <ul>
              {(
                [
                  [tx(locale, "Unbilled", "غير مفوتر"), stats.unbilled, stats.unbilled + stats.invoiced + stats.paid, "color-mix(in srgb, var(--bar) 35%, white)"],
                  [tx(locale, "Invoiced", "مفوتر"), stats.invoiced, stats.unbilled + stats.invoiced + stats.paid, "color-mix(in srgb, var(--accent) 55%, var(--bar))"],
                  [tx(locale, "Paid", "مدفوع"), stats.paid, stats.unbilled + stats.invoiced + stats.paid, "var(--accent)"],
                ] as const
              ).map(([label, value, total, color]) => (
                <li key={label} className="dk-meter">
                  <span>{label}</span>
                  <i>
                    <u style={{ width: `${total ? (value / total) * 100 : 0}%`, background: color }} />
                  </i>
                  <b>{formatMoney(value)}</b>
                </li>
              ))}
            </ul>
          </article>
        </section>

        <section className="dk-section">
          <h2>{tx(locale, "Portfolio breakdown", "تكوين المحفظة")}</h2>
          <div className="dk-charts">
            {(
              [
                [
                  tx(locale, "Case status", "حالة القضايا"),
                  tx(locale, "By milestone", "حسب المرحلة"),
                  pipelinePhases(pipeline, files, locale).filter((phase) => phase.count > 0).map((phase) => ({ label: phase.label, value: phase.count })),
                  pipelinePhases(pipeline, files, locale).filter((phase) => phase.count > 0).map((phase) => phase.color),
                ],
                [
                  tx(locale, "Payment status", "حالة الدفع"),
                  tx(locale, "Arbitration charges", "رسوم التحكيم"),
                  [
                    { label: tx(locale, "Paid", "مدفوع"), value: stats.paid },
                    { label: tx(locale, "Unpaid", "غير مدفوع"), value: stats.invoiced },
                    { label: tx(locale, "Unbilled", "غير مفوتر"), value: stats.unbilled },
                  ],
                  ["var(--accent)", "color-mix(in srgb, var(--accent) 55%, var(--bar))", "color-mix(in srgb, var(--bar) 35%, white)"],
                ],
                [tx(locale, "Branch mix", "الفروع"), tx(locale, "By branch", "حسب الفرع"), countBy(files, (file) => file.branch), themeStops],
                [tx(locale, "Product mix", "المنتجات"), tx(locale, "By product class", "حسب فئة المنتج"), countBy(files, (file) => file.product), themeStops],
                [tx(locale, "Location mix", "المواقع"), tx(locale, "By state", "حسب الولاية"), countBy(files, (file) => file.emirate), themeStops],
              ] as const
            ).map(([title, hint, rows, colors]) => (
              <div className="dk-panel" key={title}>
                <div className="dk-panel-head">
                  {title}
                  <span>{hint}</span>
                </div>
                <div className="dk-panel-body">
                  <Donut rows={[...rows]} colors={[...colors]} />
                </div>
              </div>
            ))}
            <div className="dk-panel">
              <div className="dk-panel-head">
                {tx(locale, "Batch volume", "حجم الدفعات")}
                <span>{tx(locale, "Cases per batch", "قضايا كل دفعة")}</span>
              </div>
              <div className="dk-panel-body">
                <div className="dk-bars">
                  {countBy(files, (file) => file.batch).map((row) => (
                    <div key={row.label}>
                      <span>{row.label}</span>
                      <b style={{ width: `${Math.max(12, (row.value / files.length) * 100)}%` }} />
                      <span>{row.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
      {dialog}
    </Shell>
  );
}

const PANE_MIN = 200;
const PANE_MAX = 960;

function useSplitPane(storageKey = "sulh-case-pane") {
  const [pane, setPane] = useState(560);
  const paneWidth = useRef(560);
  const splitRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = Number(localStorage.getItem(storageKey));
    if (saved >= PANE_MIN && saved <= PANE_MAX) {
      paneWidth.current = saved;
      setPane(saved);
    }
  }, [storageKey]);

  function resizePane(next: number) {
    const width = Math.round(Math.min(PANE_MAX, Math.max(PANE_MIN, next)));
    paneWidth.current = width;
    setPane(width);
    localStorage.setItem(storageKey, String(width));
  }

  function dragPane(event: ReactPointerEvent<HTMLDivElement>) {
    event.preventDefault();
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    const startX = event.clientX;
    const start = paneWidth.current;
    const rtl = document.documentElement.dir === "rtl";
    splitRef.current?.setAttribute("data-dragging", "true");
    const move = (pointer: globalThis.PointerEvent) => {
      const box = splitRef.current?.getBoundingClientRect().width ?? 1200;
      const delta = pointer.clientX - startX;
      resizePane(Math.min(start + (rtl ? delta : -delta), box - 300));
    };
    const stop = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", stop);
      handle.removeEventListener("pointercancel", stop);
      splitRef.current?.removeAttribute("data-dragging");
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", stop);
    handle.addEventListener("pointercancel", stop);
  }

  return { pane, splitRef, resizePane, dragPane };
}

function SplitBar({
  pane,
  label,
  onDrag,
  onResize,
}: {
  pane: number;
  label: string;
  onDrag: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onResize: (next: number) => void;
}) {
  return (
    <div
      className="vt-grip"
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuemin={200}
      aria-valuemax={960}
      aria-valuenow={pane}
      tabIndex={0}
      onPointerDown={onDrag}
      onKeyDown={(event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        const step = event.shiftKey ? 48 : 16;
        const rtl = document.documentElement.dir === "rtl";
        const grow = event.key === "ArrowLeft" ? !rtl : rtl;
        onResize(pane + (grow ? step : -step));
      }}
    />
  );
}

type CaseTab = "cases" | "interim" | "notices" | "awards";

function caseTab(value?: string): CaseTab {
  return value === "interim" || value === "notices" || value === "awards" ? value : "cases";
}

function CaseTabs({ locale, tab }: { locale: Locale; tab: CaseTab }) {
  const router = useRouter();
  const path = usePathname();
  const base = path.includes("/matters") ? path : localePath(locale, "/workspace/matters");
  const go = (next: CaseTab) => router.replace(next === "cases" ? base : `${base}?tab=${next}`);
  const papers = tab === "notices" || tab === "awards";
  const items: [CaseTab, string][] = [
    ["cases", tx(locale, "Cases", "القضايا")],
    ["interim", tx(locale, "Interim awards", "أحكام مؤقتة")],
    ["notices", tx(locale, "Notices & awards", "الإخطارات والأحكام")],
  ];
  return (
    <div className="tn-tabs case-tabs" role="tablist">
      {items.map(([id, label]) => (
        <button key={id} type="button" role="tab" data-on={id === "notices" ? papers : tab === id} onClick={() => go(id === "notices" && tab === "awards" ? "awards" : id)}>
          {label}
        </button>
      ))}
    </div>
  );
}

function PaperSwitch({ locale, tab }: { locale: Locale; tab: "notices" | "awards" }) {
  const router = useRouter();
  const path = usePathname();
  const base = path.includes("/matters") ? path : localePath(locale, "/workspace/matters");
  return (
    <div className="dk-chips" style={{ marginBottom: "0.75rem" }}>
      <button type="button" data-on={tab === "notices"} onClick={() => router.replace(`${base}?tab=notices`)}>
        {tx(locale, "Notices", "الإخطارات")}
      </button>
      <button type="button" data-on={tab === "awards"} onClick={() => router.replace(`${base}?tab=awards`)}>
        {tx(locale, "Final awards", "الأحكام النهائية")}
      </button>
    </div>
  );
}

export function MattersScreen({ locale, tab }: { locale: Locale; tab?: string }) {
  const registry = useRegistry();
  const names = milestoneName[locale];
  const steps = runningSteps(registry.processes, registry.prefs.processId);
  const diagram = useMemo(() => {
    if (!registry.bpmn?.xml) return null;
    try {
      return parseBpmn(registry.bpmn.xml, registry.bpmn.fileName);
    } catch {
      return null;
    }
  }, [registry.bpmn]);
  const stageName = (file: CaseFile) => steps.find((step) => step.id === fileStageId(file))?.name ?? names[file.milestone];
  const categoryOf = (file: CaseFile) => {
    const step = steps.find((item) => item.id === fileStageId(file));
    if (step?.category && PHASE_RULES.some((rule) => rule.id === step.category)) return categoryName(step.category, locale);
    const node = diagram?.nodes.find((item) => item.id === file.flowNodeId);
    const phase = stepPhase(step?.name ?? node?.name ?? names[file.milestone]);
    return phase ? categoryName(phase.id, locale) : "—";
  };
  const stageColorFor = (label: string) => {
    const step = steps.find((item) => item.name === label);
    const code = step && isMilestoneStep(step.id) ? step.id : MILESTONES[Math.max(0, steps.findIndex((item) => item.name === label)) % MILESTONES.length];
    return stageColor[code] ?? stageColor.commencement;
  };
  const [openId, setOpenId] = useState<string | null>(null);
  const split = useSplitPane();
  const { askConfirm, dialog } = useFlowConfirm();
  const open = (file: CaseFile) => setOpenId((current) => (current === file.id ? null : file.id));
  const selected = registry.cases.find((file) => file.id === openId) ?? null;

  const columns: Column<CaseFile>[] = [
    {
      key: "case",
      label: tx(locale, "Case no.", "رقم القضية"),
      value: (file) => file.caseNumber,
      render: (file) => (
        <button type="button" className="ui-ref" data-on={openId === file.id} onClick={() => open(file)}>
          {file.caseNumber}
        </button>
      ),
    },
    { key: "batch", label: tx(locale, "Batch", "الدفعة"), value: (file) => file.batch },
    { key: "loan", label: tx(locale, "Loan number", "رقم التمويل"), value: (file) => file.loanNumber },
    {
      key: "customer",
      label: tx(locale, "Customer", "العميل"),
      value: (file) => file.customer,
      render: (file) => (
        <span className="ui-person">
          <Avatar name={file.customer} />
          {file.customer}
        </span>
      ),
    },
    { key: "emirate", label: geoLabel(useRegistry().prefs.dataset, locale), value: (file) => file.emirate },
    { key: "lender", label: tx(locale, "Lender", "الممول"), value: (file) => file.lender, optional: true },
    { key: "product", label: tx(locale, "Product", "المنتج"), value: (file) => file.product, optional: true },
    { key: "branch", label: tx(locale, "Branch", "الفرع"), value: (file) => file.branch, optional: true },
    { key: "financed", label: tx(locale, "Financed", "المموَّل"), value: (file) => file.financed, money: true, sum: true },
    { key: "pos", label: tx(locale, "Current POS", "الرصيد"), value: (file) => file.pos, money: true, sum: true },
    { key: "claim", label: tx(locale, "Claim", "المطالبة"), value: (file) => file.claim, money: true, sum: true, optional: true },
    {
      key: "stage",
      label: tx(locale, "Category", "الفئة"),
      value: (file) => {
        const name = categoryOf(file);
        const at = PHASE_RULES.findIndex((rule) => (locale === "ar" ? rule.ar : rule.en) === name);
        return at < 0 ? 99 : at;
      },
      render: (file) => {
        const name = categoryOf(file);
        const rule = PHASE_RULES.find((item) => (locale === "ar" ? item.ar : item.en) === name);
        return <StagePill code={rule ? PHASE_MARK[rule.id] : file.milestone} locale={locale} label={name} title={stageName(file)} />;
      },
    },
    { key: "pod", label: tx(locale, "Delivery", "التسليم"), value: (file) => podOf(file), render: (file) => <Status pod={podOf(file)} locale={locale} /> },
    {
      key: "team",
      label: tx(locale, "Team", "الفريق"),
      value: (file) => `${file.caseManager} ${file.arbitrator}`,
      render: (file) => (
        <span className="ui-team">
          <Avatar name={file.caseManager} title={tx(locale, "Case manager", "مدير القضية")} />
          <Avatar name={file.arbitrator} title={tx(locale, "Arbitrator", "المحكم")} />
        </span>
      ),
    },
  ];

  const filters: FilterDef<CaseFile>[] = [
    ...(steps.length
      ? [
          ...steps.map((step) => ({ key: `stage-${step.id}`, label: step.name, group: "stage", test: (file: CaseFile) => fileStageId(file) === step.id })),
          ...MILESTONES.filter((code) => steps.every((step) => step.id !== code)).map((code) => ({
            key: `stage-${code}`,
            label: names[code],
            group: "stage",
            test: (file: CaseFile) => file.milestone === code && steps.every((step) => step.id !== fileStageId(file)),
          })),
        ]
      : MILESTONES.map((code) => ({ key: `stage-${code}`, label: names[code], group: "stage", test: (file: CaseFile) => file.milestone === code }))),
    { key: "pod-pending", label: tx(locale, "Awaiting POD", "بانتظار الإثبات"), group: "pod", test: (file) => podOf(file) === "pending" },
    { key: "pod-returned", label: tx(locale, "Returned", "مرتجع"), group: "pod", test: (file) => podOf(file) === "returned" },
    { key: "pod-done", label: tx(locale, "Delivered", "تم التسليم"), group: "pod", test: (file) => podOf(file) === "done" },
    { key: "open", label: tx(locale, "Open files", "ملفات مفتوحة"), group: "state", test: (file) => !file.locked },
    { key: "locked", label: tx(locale, "Locked at award", "مقفلة عند الحكم"), group: "state", test: (file) => file.locked },
    { key: "no-arb", label: tx(locale, "No arbitrator yet", "بدون محكم"), group: "team", test: (file) => !file.arbitrator },
    { key: "big", label: tx(locale, `POS above ${formatMoney(100000)}`, `رصيد فوق ${formatMoney(100000)}`), group: "exposure", test: (file) => file.pos > 100000 },
  ];

  const groups: GroupDef<CaseFile>[] = [
    {
      key: "stage",
      label: tx(locale, "Milestone", "المرحلة"),
      value: (file) => stageName(file),
      order: steps.length ? steps.map((step) => step.name) : MILESTONES.map((code) => names[code]),
      color: (value) => stageColorFor(value),
    },
    { key: "emirate", label: geoLabel(useRegistry().prefs.dataset, locale), value: (file) => file.emirate },
    { key: "lender", label: tx(locale, "Lender", "الممول"), value: (file) => file.lender },
    { key: "product", label: tx(locale, "Product", "المنتج"), value: (file) => file.product },
    { key: "batch", label: tx(locale, "Batch", "الدفعة"), value: (file) => file.batch },
    { key: "branch", label: tx(locale, "Branch", "الفرع"), value: (file) => file.branch },
    { key: "manager", label: tx(locale, "Case manager", "مدير القضية"), value: (file) => file.caseManager },
    { key: "arbitrator", label: tx(locale, "Arbitrator", "المحكم"), value: (file) => file.arbitrator },
  ];

  const measures: Measure<CaseFile>[] = [
    { key: "pos", label: tx(locale, "Current POS", "الرصيد"), value: (file) => file.pos, money: true },
    { key: "financed", label: tx(locale, "Financed", "المموَّل"), value: (file) => file.financed, money: true },
    { key: "claim", label: tx(locale, "Claim", "المطالبة"), value: (file) => file.claim, money: true },
  ];

  const desk = caseTab(tab);
  const tabs = <CaseTabs locale={locale} tab={desk} />;
  if (desk === "interim") return <InterimScreen locale={locale} tabs={tabs} />;
  if (desk === "notices") return <NoticesScreen locale={locale} tabs={tabs} />;
  if (desk === "awards") return <AwardsScreen locale={locale} tabs={tabs} />;

  return (
    <Shell locale={locale}>
      <div
        ref={split.splitRef}
        className={`dk-page vt-split${selected ? " vt-resize" : ""}`}
        data-open={selected ? "true" : "false"}
        style={selected ? { ["--pane" as string]: `${split.pane}px` } : undefined}
      >
        <div className="vt-list">
        {tabs}
        <DataView
          key={registry.focus}
          locale={locale}
          title={tx(locale, "Cases", "القضايا")}
          subtitle={tx(locale, "Every file on the path from Start to the award.", "كل الملفات على المسار من البداية حتى الحكم.")}
          icon={Briefcase}
          rows={registry.cases}
          rowKey={(file) => file.id}
          columns={columns}
          filters={filters}
          groups={groups}
          measures={measures}
          defaultFilters={registry.focus === "all" ? [] : [`stage-${registry.focus}`]}
          search={(file) => [file.caseNumber, file.loanNumber, file.customer, file.location, file.batch, file.lender, file.emirate, categoryOf(file), stageName(file)].join(" ")}
          exportName="sulh-cases"
          activeKey={openId ?? undefined}
          onOpen={open}
          actions={
            registry.can("import") ? (
              <>
                <button type="button" className="dk-btn" onClick={registry.openPod}>
                  <Truck size={14} /> {tx(locale, "Upload POD", "رفع إثبات التسليم")}
                </button>
                <button type="button" className="dk-btn solid" onClick={registry.openImport}>
                  <Upload size={14} /> {tx(locale, "Upload batch", "رفع دفعة")}
                </button>
              </>
            ) : null
          }
          kanban={{
            group: "stage",
            card: (file) => (
              <div className="ui-kcard">
                <div className="ui-kcard-top">
                  <b>{file.customer}</b>
                  <Status pod={podOf(file)} locale={locale} compact />
                </div>
                <small>
                  {file.caseNumber} · {file.loanNumber}
                </small>
                <p>
                  <MapPin size={12} /> {file.emirate} · {file.product}
                </p>
                <div className="ui-kcard-foot">
                  <strong>{formatMoney(file.pos)}</strong>
                  <span className="ui-team">
                    {file.locked ? <Lock size={13} className="ui-lock" /> : null}
                    <Avatar name={file.caseManager} title={tx(locale, "Case manager", "مدير القضية")} />
                    <Avatar name={file.arbitrator} title={tx(locale, "Arbitrator", "المحكم")} />
                  </span>
                </div>
              </div>
            ),
            onMove: (file, value) => {
              const step = steps.find((item) => item.name === value);
              if (step && steps.some((item) => !isMilestoneStep(item.id))) {
                askConfirm({ title: tx(locale, "Move this case?", "نقل هذه القضية؟"), body: tx(locale, `${file.caseNumber} moves to ${step.name}.`, `تنتقل ${file.caseNumber} إلى ${step.name}.`), yes: tx(locale, "Move", "انقل"), run: () => registry.placeCase(file.id, step.id) });
                return;
              }
              const target = MILESTONES.findIndex((code) => names[code] === value);
              const now = MILESTONES.indexOf(file.milestone);
              if (target === now) return;
              if (!registry.mayAdvance(file)) return registry.notify(tx(locale, "Your role cannot move this case.", "لا يسمح دورك بتحريك هذه القضية."));
              if (target === now + 1) askConfirm({ title: tx(locale, "Move to the next stage?", "الانتقال إلى المرحلة التالية؟"), body: tx(locale, `${file.caseNumber} moves one stage forward.`, `تتقدم ${file.caseNumber} مرحلة واحدة.`), yes: tx(locale, "Move on", "انتقل"), run: () => registry.advanceOne(file.id) });
              else registry.notify(tx(locale, "Cases move forward one stage at a time.", "تنتقل القضايا مرحلة واحدة في كل مرة."));
            },
          }}
          bulk={(rows, clear) => (
            <>
              {registry.can("advance") ? (
                <button type="button" className="dk-btn" onClick={() => askConfirm({ title: tx(locale, "Move the selected cases on?", "نقل القضايا المحددة؟"), body: tx(locale, `${rows.length} selected cases move to the next stage.`, `تنتقل ${rows.length} قضايا محددة إلى المرحلة التالية.`), yes: tx(locale, "Move on", "انتقل"), run: () => registry.advanceMany(rows.map((file) => file.id)) })}>
                  <ArrowRight size={14} /> {tx(locale, "Next stage", "المرحلة التالية")}
                </button>
              ) : null}
              {registry.can("deliver") ? (
                <button type="button" className="dk-btn" onClick={() => registry.markMany(rows.map((file) => file.id))}>
                  <PackageCheck size={14} /> {tx(locale, "Confirm delivery", "تأكيد التسليم")}
                </button>
              ) : null}
              {registry.can("duplicate") ? (
                <button
                  type="button"
                  className="dk-btn"
                  onClick={() => {
                    registry.duplicateCases(rows.map((file) => file.id));
                    clear();
                  }}
                >
                  <Copy size={14} /> {tx(locale, "Duplicate", "نسخ")}
                </button>
              ) : null}
              {registry.can("delete") ? (
                <button
                  type="button"
                  className="dk-btn danger"
                  onClick={() => {
                    if (!window.confirm(tx(locale, `Delete ${rows.length} case(s)?`, `حذف ${rows.length} قضية؟`))) return;
                    registry.removeCases(rows.map((file) => file.id));
                    clear();
                  }}
                >
                  <Trash2 size={14} /> {tx(locale, "Delete", "حذف")}
                </button>
              ) : null}
            </>
          )}
        />
        </div>
        {selected ? (
          <SplitBar
            pane={split.pane}
            label={tx(locale, "Resize the case panel", "تغيير عرض لوحة القضية")}
            onDrag={split.dragPane}
            onResize={split.resizePane}
          />
        ) : null}
        {selected ? <MatterScreen key={selected.id} locale={locale} id={selected.id} pane onClose={() => setOpenId(null)} /> : null}
      </div>
      {dialog}
    </Shell>
  );
}

function sameDoc(a: DocRequest | null, b: DocRequest) {
  return !!a && a.caseId === b.caseId && a.kind === b.kind && a.code === b.code && a.title === b.title;
}

/** The record itself, with its documents, instead of the full case page. */
function RecordPane({
  locale,
  file,
  request,
  kicker,
  reference,
  facts,
  docs,
  extra,
  empty,
}: {
  locale: Locale;
  file: CaseFile | null;
  request: DocRequest | null;
  kicker: string;
  reference?: string;
  facts: [string, ReactNode][];
  docs: DocRequest[];
  extra?: ReactNode;
  empty: string;
}) {
  const registry = useRegistry();
  const [current, setCurrent] = useState(request);
  const shown = current && request && current.caseId === request.caseId ? current : request;
  const { url, failed, name } = usePdf(shown);

  if (!file) {
    return (
      <aside className="vt-preview">
        <div className="ml-placeholder">
          <FileText size={36} />
          {empty}
        </div>
      </aside>
    );
  }

  if (!shown) {
    return (
      <aside className="vt-preview">
        <header>
          <div className="rp-id">
            <b>{kicker}</b>
            <small>
              {reference ? <>{reference} · </> : null}
              <Link href={localePath(locale, `/workspace/matters/${file.id}`)} className="ui-ref">
                {file.caseNumber}
              </Link>
              {" · "}
              {file.customer}
            </small>
          </div>
          <div className="rp-tools">{extra}</div>
        </header>
        <dl className="rp-facts">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <div className="ml-placeholder">
          <FileText size={28} />
          {tx(locale, "The PDF appears after the arbitrator passes the order.", "يظهر الملف بعد أن يصدر المحكم الأمر.")}
        </div>
      </aside>
    );
  }

  return (
    <aside className="vt-preview">
      <header>
        <div className="rp-id">
          <b>{kicker}</b>
          <small>
            {reference ? <>{reference} · </> : null}
            <Link href={localePath(locale, `/workspace/matters/${file.id}`)} className="ui-ref">
              {file.caseNumber}
            </Link>
            {" · "}
            {file.customer}
          </small>
        </div>
        <div className="rp-tools">
          {extra}
          <Link href={localePath(locale, `/workspace/matters/${file.id}`)} className="dk-btn" title={tx(locale, "Open case", "فتح القضية")}>
            <ExternalLink size={14} />
          </Link>
          <button type="button" className="dk-btn" title={tx(locale, "Full screen", "ملء الشاشة")} onClick={() => registry.openDoc(shown)}>
            <Maximize2 size={14} />
          </button>
          {url ? (
            <a className="dk-btn" href={url} download={name} title={tx(locale, "Download", "تنزيل")}>
              <Download size={14} />
            </a>
          ) : null}
        </div>
      </header>
      <dl className="rp-facts">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <nav className="vt-tabs">
        {docs.map((doc) => (
          <button key={`${doc.kind}-${doc.code ?? ""}-${doc.title}`} type="button" data-on={sameDoc(shown, doc)} onClick={() => setCurrent(doc)}>
            <FileText size={12} /> {doc.title}
          </button>
        ))}
      </nav>
      <div className="vt-frame">
        {url ? (
          <iframe key={url} src={`${url}#toolbar=0&navpanes=0&view=FitH`} title={shown.title} />
        ) : failed ? (
          <div className="ml-placeholder">{tx(locale, "This document could not be generated.", "تعذّر إنشاء هذا المستند.")}</div>
        ) : (
          <div className="ml-placeholder">
            <RefreshCw size={22} className="ml-spin" />
            {tx(locale, "Preparing PDF…", "جارٍ تجهيز الملف…")}
          </div>
        )}
      </div>
    </aside>
  );
}

type HearingRow = { file: CaseFile; line: HearingLine };

function hearingDay(when: string, locale: Locale) {
  const start = parseWhen(when);
  if (!start) return locale === "ar" ? "بدون موعد" : "Unscheduled";
  return start.toLocaleDateString(locale === "ar" ? "ar" : "en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

export function HearingsScreen({ locale }: { locale: Locale }) {
  const { cases, openBooking, openTask, prefs } = useRegistry();
  const names = milestoneName[locale];
  const rows: HearingRow[] = cases.flatMap((file) => file.hearings.filter((line) => sittingReady(line)).map((line) => ({ file, line })));
  const [openId, setOpenId] = useState<string | null>(null);
  const active = rows.find((row) => `${row.file.id}-${row.line.code}` === openId) ?? null;
  const split = useSplitPane();

  return (
    <Shell locale={locale}>
      <div
        ref={split.splitRef}
        className={`dk-page vt-split${active ? " vt-resize" : ""}`}
        data-open={active ? "true" : "false"}
        style={active ? { ["--pane" as string]: `${split.pane}px` } : undefined}
      >
        <div className="vt-list">
        <DataView
          locale={locale}
          title={tx(locale, "Hearings", "الجلسات")}
          subtitle={tx(locale, "Select a sitting to open it and its documents.", "اختر جلسة لفتحها ومستنداتها.")}
          icon={Gavel}
          rows={rows}
          rowKey={(row) => `${row.file.id}-${row.line.code}`}
          onOpen={(row) => setOpenId(`${row.file.id}-${row.line.code}`)}
          exportName="sulh-hearings"
          search={(row) => [hearingNo(cases, row.file.id, row.line.code), row.file.caseNumber, row.file.customer, row.file.arbitrator, row.line.when].join(" ")}
          columns={[
            {
              key: "hearing",
              label: tx(locale, "Hearing no.", "رقم الجلسة"),
              value: (row) => hearingNo(cases, row.file.id, row.line.code),
              render: (row) => <RecordNo value={hearingNo(cases, row.file.id, row.line.code)} onOpen={() => setOpenId(`${row.file.id}-${row.line.code}`)} />,
            },
            { key: "case", label: tx(locale, "Case no.", "رقم القضية"), value: (row) => row.file.caseNumber, render: (row) => <CaseLink file={row.file} locale={locale} /> },
            { key: "customer", label: tx(locale, "Customer", "العميل"), value: (row) => row.file.customer },
            {
              key: "sitting",
              label: tx(locale, "Sitting", "الجلسة"),
              value: (row) => MILESTONES.indexOf(row.line.code),
              render: (row) => <StagePill code={row.line.code} locale={locale} />,
            },
            { key: "when", label: tx(locale, "When", "الموعد"), value: (row) => row.line.when },
            { key: "mode", label: tx(locale, "Mode", "النمط"), value: (row) => row.line.mode },
            {
              key: "outcome",
              label: tx(locale, "Outcome", "النتيجة"),
              value: (row) => row.line.outcome,
              render: (row) => <Outcome value={row.line.outcome} />,
            },
            {
              key: "arbitrator",
              label: tx(locale, "Arbitrator", "المحكم"),
              value: (row) => row.file.arbitrator,
              render: (row) => (
                <span className="ui-person">
                  <Avatar name={row.file.arbitrator} />
                  {row.file.arbitrator || "—"}
                </span>
              ),
            },
            {
              key: "pod",
              label: tx(locale, "Delivery", "التسليم"),
              value: (row) => row.line.pod,
              render: (row) => <Status pod={row.line.pod} locale={locale} />,
            },
            { key: "claim", label: tx(locale, "Claim", "المطالبة"), value: (row) => row.file.claim, money: true, sum: true, optional: true },
            {
              key: "join",
              label: tx(locale, "Video", "الفيديو"),
              value: () => "",
              render: (row) => (sittingReady(row.line) ? <JoinMenu locale={locale} caseId={row.file.id} code={row.line.code} /> : null),
            },
            {
              key: "doc",
              label: tx(locale, "Document", "المستند"),
              value: () => "",
              render: (row) => {
                const order = passedOrder(row.file, row.line);
                return order ? <DocButton request={order} /> : null;
              },
            },
          ]}
          filters={[
            { key: "listed", label: tx(locale, "Listed", "مدرجة"), group: "outcome", test: (row) => row.line.outcome === "Listed" },
            { key: "heard", label: tx(locale, "Heard", "انعقدت"), group: "outcome", test: (row) => row.line.outcome !== "Listed" },
            {
              key: "today",
              label: tx(locale, "Today", "اليوم"),
              group: "date",
              test: (row) => {
                const start = parseWhen(row.line.when);
                if (!start) return false;
                const now = new Date();
                return start.getFullYear() === now.getFullYear() && start.getMonth() === now.getMonth() && start.getDate() === now.getDate();
              },
            },
            { key: "pending", label: tx(locale, "Awaiting POD", "بانتظار الإثبات"), group: "pod", test: (row) => row.line.pod === "pending" },
            { key: "returned", label: tx(locale, "Returned", "مرتجع"), group: "pod", test: (row) => row.line.pod === "returned" },
          ]}
          groups={[
            {
              key: "sitting",
              label: tx(locale, "Sitting", "الجلسة"),
              value: (row) => names[row.line.code],
              order: ["hearing_1", "hearing_2", "hearing_3"].map((code) => names[code as MilestoneCode]),
              color: (value) => stageColor[MILESTONES.find((code) => names[code] === value) ?? "hearing_1"],
            },
            { key: "outcome", label: tx(locale, "Outcome", "النتيجة"), value: (row) => row.line.outcome },
            { key: "arbitrator", label: tx(locale, "Arbitrator", "المحكم"), value: (row) => row.file.arbitrator },
            { key: "mode", label: tx(locale, "Mode", "النمط"), value: (row) => row.line.mode },
            { key: "emirate", label: geoLabel(useRegistry().prefs.dataset, locale), value: (row) => row.file.emirate },
            {
              key: "date",
              label: tx(locale, "Date", "التاريخ"),
              value: (row) => hearingDay(row.line.when, locale),
              order: [...rows]
                .sort((a, b) => (parseWhen(a.line.when)?.getTime() ?? 0) - (parseWhen(b.line.when)?.getTime() ?? 0))
                .map((row) => hearingDay(row.line.when, locale))
                .filter((label, index, all) => all.indexOf(label) === index),
            },
          ]}
          defaultFilters={["today"]}
          defaultGroup="date"
          measures={[{ key: "claim", label: tx(locale, "Claim", "المطالبة"), value: (row) => row.file.claim, money: true }]}
          views={["list", "calendar", "kanban", "graph"]}
          calendar={(shown) => (
            <MonthCalendar
              weekStart={workingDays(prefs.dataset)[0]}
              onAdd={(day) => openTask("", day)}
              events={shown.flatMap((row) => {
                if (!sittingReady(row.line)) return [];
                const start = parseWhen(row.line.when);
                if (!start) return [];
                return [
                  {
                    id: `${row.file.id}-${row.line.code}`,
                    day: localDay(0, start),
                    time: `${String(start.getHours()).padStart(2, "0")}:${String(start.getMinutes()).padStart(2, "0")}`,
                    title: row.file.customer,
                    detail: `${names[row.line.code]} · ${row.line.mode}`,
                    kind: "hearing" as const,
                    href: localePath(locale, `/workspace/hearings/${row.file.id}/${row.line.code}`),
                  },
                ];
              })}
            />
          )}
          kanban={{
            group: "sitting",
            card: (row) => (
              <div className="ui-kcard">
                <div className="ui-kcard-top">
                  <b>{row.file.customer}</b>
                  <Outcome value={row.line.outcome} />
                </div>
                <small>{hearingNo(cases, row.file.id, row.line.code)}</small>
                <p>
                  <CalendarClock size={12} /> {row.line.when} · {row.line.mode}
                </p>
                <div className="ui-kcard-foot">
                  <Status pod={row.line.pod} locale={locale} compact />
                  {sittingReady(row.line) ? <JoinMenu locale={locale} caseId={row.file.id} code={row.line.code} /> : null}
                </div>
              </div>
            ),
          }}
        />
        </div>
        {active ? (
          <SplitBar
            pane={split.pane}
            label={tx(locale, "Resize the hearing panel", "تغيير عرض لوحة الجلسة")}
            onDrag={split.dragPane}
            onResize={split.resizePane}
          />
        ) : null}
        <RecordPane
          key={openId ?? "none"}
          locale={locale}
          file={active?.file ?? null}
          request={active ? passedOrder(active.file, active.line) : null}
          kicker={active ? names[active.line.code] : ""}
          reference={active ? hearingNo(cases, active.file.id, active.line.code) : undefined}
          empty={tx(locale, "Select a hearing to see the sitting and its documents.", "اختر جلسة لعرضها ومستنداتها.")}
          facts={
            active
              ? [
                  [tx(locale, "When", "الموعد"), active.line.when],
                  [tx(locale, "Mode", "النمط"), active.line.mode],
                  [tx(locale, "Outcome", "النتيجة"), active.line.outcome || "—"],
                  [tx(locale, "Arbitrator", "المحكم"), active.file.arbitrator || "—"],
                  [tx(locale, "Delivery", "التسليم"), <Status key="pod" pod={active.line.pod} locale={locale} />],
                  [tx(locale, "Courier slip", "بوليصة الشحن"), active.line.slip || "—"],
                  [tx(locale, "Claim", "المطالبة"), formatMoney(active.file.claim)],
                ]
              : []
          }
          docs={active ? caseDocuments(active.file).filter((doc) => doc.kind === "interim" || doc.kind === "award") : []}
          extra={
            active ? (
              <>
                <button type="button" className="dk-btn" onClick={() => openBooking(active.file.id, active.line.code)}>
                  <CalendarPlus size={14} /> {tx(locale, "Schedule", "جدولة")}
                </button>
                {sittingReady(active.line) ? <JoinMenu locale={locale} caseId={active.file.id} code={active.line.code} /> : null}
              </>
            ) : null
          }
        />
      </div>
    </Shell>
  );
}

type NoticeRow = { file: CaseFile; line: NoticeLine };

export function NoticesScreen({ locale, tabs }: { locale: Locale; tabs?: ReactNode }) {
  const { cases, markMany } = useRegistry();
  const names = milestoneName[locale];
  const rows: NoticeRow[] = cases.flatMap((file) => file.notices.filter((line) => line.sent).map((line) => ({ file, line })));
  const [openId, setOpenId] = useState<string | null>(null);
  const active = rows.find((row) => `${row.file.id}-${row.line.code}` === openId) ?? null;
  const split = useSplitPane();
  const noticeDoc = (row: NoticeRow): DocRequest => ({ caseId: row.file.id, kind: "notice", code: row.line.code, title: milestoneName.en[row.line.code] });
  const podLabel = (pod: Pod) => podWord(locale, pod);

  return (
    <Shell locale={locale}>
      <div
        ref={split.splitRef}
        className={`dk-page vt-split${active ? " vt-resize" : ""}`}
        data-open={active ? "true" : "false"}
        style={active ? { ["--pane" as string]: `${split.pane}px` } : undefined}
      >
        <div className="vt-list">
        {tabs}
        {tabs ? <PaperSwitch locale={locale} tab="notices" /> : null}
        <DataView
          locale={locale}
          title={tx(locale, "Notices", "الإخطارات")}
          subtitle={tx(locale, "Select a notice to open it and its documents.", "اختر إخطاراً لفتحه ومستنداته.")}
          icon={Mail}
          rows={rows}
          rowKey={(row) => `${row.file.id}-${row.line.code}`}
          onOpen={(row) => setOpenId(`${row.file.id}-${row.line.code}`)}
          exportName="sulh-notices"
          search={(row) => [noticeNo(cases, row.file.id, row.line.code), row.file.caseNumber, row.file.customer, row.line.subject, row.line.sent].join(" ")}
          columns={[
            {
              key: "number",
              label: tx(locale, "Notice no.", "رقم الإخطار"),
              value: (row) => noticeNo(cases, row.file.id, row.line.code),
              render: (row) => <RecordNo value={noticeNo(cases, row.file.id, row.line.code)} onOpen={() => setOpenId(`${row.file.id}-${row.line.code}`)} />,
            },
            { key: "case", label: tx(locale, "Case no.", "رقم القضية"), value: (row) => row.file.caseNumber, render: (row) => <CaseLink file={row.file} locale={locale} /> },
            { key: "customer", label: tx(locale, "Customer", "العميل"), value: (row) => row.file.customer },
            {
              key: "notice",
              label: tx(locale, "Notice", "الإخطار"),
              value: (row) => MILESTONES.indexOf(row.line.code),
              render: (row) => <StagePill code={row.line.code} locale={locale} />,
            },
            { key: "sent", label: tx(locale, "Sent", "أُرسل"), value: (row) => row.line.sent },
            { key: "mode", label: tx(locale, "Mode", "الوسيلة"), value: (row) => row.line.mode },
            { key: "by", label: tx(locale, "Sent by", "أرسل بواسطة"), value: (row) => row.line.sentBy, optional: true },
            {
              key: "pod",
              label: tx(locale, "Delivery", "التسليم"),
              value: (row) => row.line.pod,
              render: (row) => <Status pod={row.line.pod} locale={locale} />,
            },
            {
              key: "doc",
              label: tx(locale, "Document", "المستند"),
              value: () => "",
              render: (row) => <DocButton request={{ caseId: row.file.id, kind: "notice", code: row.line.code, title: milestoneName.en[row.line.code] }} />,
            },
          ]}
          filters={[
            { key: "pending", label: tx(locale, "Awaiting POD", "بانتظار الإثبات"), group: "pod", test: (row) => row.line.pod === "pending" },
            { key: "returned", label: tx(locale, "Returned", "مرتجع"), group: "pod", test: (row) => row.line.pod === "returned" },
            { key: "done", label: tx(locale, "Delivered", "تم التسليم"), group: "pod", test: (row) => row.line.pod === "done" },
            ...(["notice_1", "notice_2", "notice_3"] as const).map((code) => ({
              key: code,
              label: names[code],
              group: "notice",
              test: (row: NoticeRow) => row.line.code === code,
            })),
          ]}
          groups={[
            {
              key: "pod",
              label: tx(locale, "Delivery", "التسليم"),
              value: (row) => podLabel(row.line.pod),
              order: [podLabel("pending"), podLabel("returned"), podLabel("done"), podLabel("na")],
              color: (value) => (value === podLabel("done") ? "#0f766e" : value === podLabel("returned") ? "#b42318" : value === podLabel("pending") ? "#b45309" : "#94a3b8"),
            },
            { key: "notice", label: tx(locale, "Notice", "الإخطار"), value: (row) => names[row.line.code] },
            { key: "mode", label: tx(locale, "Mode", "الوسيلة"), value: (row) => row.line.mode },
            { key: "emirate", label: geoLabel(useRegistry().prefs.dataset, locale), value: (row) => row.file.emirate },
          ]}
          measures={[{ key: "pos", label: tx(locale, "Current POS", "الرصيد"), value: (row) => row.file.pos, money: true }]}
          kanban={{
            group: "pod",
            card: (row) => (
              <div className="ui-kcard">
                <div className="ui-kcard-top">
                  <b>{row.file.customer}</b>
                  <StagePill code={row.line.code} locale={locale} />
                </div>
                <small>{noticeNo(cases, row.file.id, row.line.code)}</small>
                <p>
                  <Truck size={12} /> {row.line.sent || "—"} · {row.line.mode}
                </p>
              </div>
            ),
            onMove: (row, value) => {
              if (value === podLabel("done") && row.line.pod === "pending") markMany([row.file.id]);
            },
          }}
          bulk={(selected, clear) => (
            <button
              type="button"
              className="dk-btn"
              onClick={() => {
                markMany([...new Set(selected.map((row) => row.file.id))]);
                clear();
              }}
            >
              <PackageCheck size={14} /> {tx(locale, "Confirm delivery", "تأكيد التسليم")}
            </button>
          )}
        />
        </div>
        {active ? (
          <SplitBar
            pane={split.pane}
            label={tx(locale, "Resize the notice panel", "تغيير عرض لوحة الإخطار")}
            onDrag={split.dragPane}
            onResize={split.resizePane}
          />
        ) : null}
        <RecordPane
          key={openId ?? "none"}
          locale={locale}
          file={active?.file ?? null}
          request={active ? noticeDoc(active) : null}
          kicker={active ? names[active.line.code] : ""}
          reference={active ? noticeNo(cases, active.file.id, active.line.code) : undefined}
          empty={tx(locale, "Select a notice to see it and its documents.", "اختر إخطاراً لعرضه ومستنداته.")}
          facts={
            active
              ? [
                  [tx(locale, "Sent", "أُرسل"), active.line.sent || "—"],
                  [tx(locale, "Mode", "الوسيلة"), active.line.mode],
                  [tx(locale, "Sent by", "أرسل بواسطة"), active.line.sentBy || "—"],
                  [tx(locale, "Delivery", "التسليم"), <Status key="pod" pod={active.line.pod} locale={locale} />],
                  [tx(locale, "Courier slip", "بوليصة الشحن"), active.line.slip || "—"],
                ]
              : []
          }
          docs={active ? caseDocuments(active.file).filter((doc) => doc.kind === "notice") : []}
        />
      </div>
    </Shell>
  );
}

export function AwardsScreen({ locale, tabs }: { locale: Locale; tabs?: ReactNode }) {
  const registry = useRegistry();
  const rows = registry.cases.filter((file) => file.milestone === "award");
  const [openId, setOpenId] = useState<string | null>(null);
  const active = rows.find((file) => file.id === openId) ?? null;
  const split = useSplitPane();
  return (
    <Shell locale={locale}>
      <div
        ref={split.splitRef}
        className={`dk-page vt-split${active ? " vt-resize" : ""}`}
        data-open={active ? "true" : "false"}
        style={active ? { ["--pane" as string]: `${split.pane}px` } : undefined}
      >
        <div className="vt-list">
        {tabs}
        {tabs ? <PaperSwitch locale={locale} tab="awards" /> : null}
        <DataView
          locale={locale}
          title={tx(locale, "Final awards", "الأحكام النهائية")}
          subtitle={tx(locale, "Select an award to open it and its documents.", "اختر حكماً لفتحه ومستنداته.")}
          icon={AwardIcon}
          views={["list", "graph"]}
          rows={rows}
          rowKey={(file) => file.id}
          onOpen={(file) => setOpenId(file.id)}
          exportName="sulh-awards"
          search={(file) => [awardNo(registry.cases, file.id), file.caseNumber, file.customer, file.lender, file.arbitrator].join(" ")}
          columns={[
            {
              key: "award",
              label: tx(locale, "Award no.", "رقم الحكم"),
              value: (file) => awardNo(registry.cases, file.id),
              render: (file) => <RecordNo value={awardNo(registry.cases, file.id)} onOpen={() => setOpenId(file.id)} />,
            },
            { key: "case", label: tx(locale, "Case no.", "رقم القضية"), value: (file) => file.caseNumber, render: (file) => <CaseLink file={file} locale={locale} /> },
            { key: "customer", label: tx(locale, "Customer", "العميل"), value: (file) => file.customer },
            { key: "claimant", label: tx(locale, "Claimant", "المدعي"), value: (file) => file.lender },
            { key: "arbitrator", label: tx(locale, "Arbitrator", "المحكم"), value: (file) => file.arbitrator },
            { key: "claim", label: tx(locale, "Claim", "المطالبة"), value: (file) => file.claim, money: true, sum: true },
            { key: "issued", label: tx(locale, "Issued", "الإصدار"), value: (file) => file.awards[0]?.date || "—" },
            {
              key: "pod",
              label: tx(locale, "Delivery", "التسليم"),
              value: (file) => file.awards[0]?.pod ?? "na",
              render: (file) => <Status pod={file.awards[0]?.pod ?? "na"} locale={locale} />,
            },
            {
              key: "doc",
              label: tx(locale, "Document", "المستند"),
              value: () => "",
              render: (file) => <DocButton request={{ caseId: file.id, kind: "award", code: "award", title: "Final award" }} />,
            },
          ]}
          groups={[
            { key: "lender", label: tx(locale, "Claimant", "المدعي"), value: (file) => file.lender },
            { key: "arbitrator", label: tx(locale, "Arbitrator", "المحكم"), value: (file) => file.arbitrator },
            { key: "emirate", label: geoLabel(registry.prefs.dataset, locale), value: (file) => file.emirate },
          ]}
          filters={[
            { key: "pending", label: tx(locale, "Awaiting POD", "بانتظار الإثبات"), group: "pod", test: (file) => file.awards[0]?.pod === "pending" },
            { key: "returned", label: tx(locale, "Returned", "مرتجع"), group: "pod", test: (file) => file.awards[0]?.pod === "returned" },
            { key: "done", label: tx(locale, "Delivered", "تم التسليم"), group: "pod", test: (file) => file.awards[0]?.pod === "done" },
          ]}
          measures={[{ key: "claim", label: tx(locale, "Claim", "المطالبة"), value: (file) => file.claim, money: true }]}
        />
        </div>
        {active ? (
          <SplitBar
            pane={split.pane}
            label={tx(locale, "Resize the award panel", "تغيير عرض لوحة الحكم")}
            onDrag={split.dragPane}
            onResize={split.resizePane}
          />
        ) : null}
        <RecordPane
          key={openId ?? "none"}
          locale={locale}
          file={active}
          request={active ? awardOf(active) : null}
          kicker={active?.awards[0]?.title || tx(locale, "Final award", "الحكم النهائي")}
          empty={tx(locale, "Select an award to see it and its documents.", "اختر حكماً لعرضه ومستنداته.")}
          facts={
            active
              ? [
                  [tx(locale, "Award no.", "رقم الحكم"), awardNo(registry.cases, active.id)],
                  [tx(locale, "Issued", "الإصدار"), active.awards[0]?.date || "—"],
                  [tx(locale, "Courier slip", "بوليصة الشحن"), active.awards[0]?.slip || "—"],
                  [tx(locale, "Arbitrator", "المحكم"), active.arbitrator || "—"],
                  [tx(locale, "Claimant", "المدعي"), active.lender],
                  [tx(locale, "Claim", "المطالبة"), formatMoney(active.claim)],
                  [tx(locale, "Delivery", "التسليم"), <Status key="pod" pod={active.awards[0]?.pod ?? "na"} locale={locale} />],
                ]
              : []
          }
          docs={active ? caseDocuments(active).filter((doc) => doc.kind === "award" || doc.kind === "interim") : []}
        />
      </div>
    </Shell>
  );
}

const awardOf = (file: CaseFile): DocRequest => ({ caseId: file.id, kind: "award", code: "award", title: "Final award" });

function InterimScreen({ locale, tabs }: { locale: Locale; tabs: ReactNode }) {
  const { cases } = useRegistry();
  const rows = cases.flatMap((file) =>
    file.interim.flatMap((line, index) => (line.pod === "na" && !line.date ? [] : [{ file, line, index }])),
  );
  return (
    <Shell locale={locale}>
      <div className="dk-page vt-split">
        <div className="vt-list">
        {tabs}
        <DataView
          locale={locale}
          title={tx(locale, "Interim awards", "أحكام مؤقتة")}
          subtitle={tx(locale, "Orders issued before the final award.", "أوامر تصدر قبل الحكم النهائي.")}
          icon={Gavel}
          rows={rows}
          rowKey={(row) => `${row.file.id}-${row.index}`}
          exportName="sulh-interim"
          search={(row) => [row.line.title, row.file.caseNumber, row.file.customer, row.line.date].join(" ")}
          columns={[
            { key: "title", label: tx(locale, "Order", "الأمر"), value: (row) => row.line.title },
            { key: "case", label: tx(locale, "Case no.", "رقم القضية"), value: (row) => row.file.caseNumber, render: (row) => <CaseLink file={row.file} locale={locale} /> },
            { key: "customer", label: tx(locale, "Customer", "العميل"), value: (row) => row.file.customer },
            { key: "date", label: tx(locale, "Issued", "الإصدار"), value: (row) => row.line.date || "—" },
            {
              key: "pod",
              label: tx(locale, "Delivery", "التسليم"),
              value: (row) => row.line.pod,
              render: (row) => <Status pod={row.line.pod} locale={locale} />,
            },
            {
              key: "doc",
              label: tx(locale, "Document", "المستند"),
              value: () => "",
              render: (row) => <DocButton request={{ caseId: row.file.id, kind: "interim", title: row.line.title }} />,
            },
          ]}
          filters={[
            { key: "pending", label: tx(locale, "Awaiting POD", "بانتظار الإثبات"), group: "pod", test: (row) => row.line.pod === "pending" },
            { key: "done", label: tx(locale, "Delivered", "تم التسليم"), group: "pod", test: (row) => row.line.pod === "done" },
          ]}
        />
        </div>
      </div>
    </Shell>
  );
}

export function VaultScreen({ locale }: { locale: Locale }) {
  const rows = useRegistry().cases.filter((file) => file.locked);
  const [pick, setPick] = useState<DocRequest | null>(null);
  const firstId = rows[0]?.id;
  const fallback = useMemo(() => (firstId ? awardOf(rows.find((file) => file.id === firstId)!) : null), [firstId]); // eslint-disable-line react-hooks/exhaustive-deps
  const active = pick && rows.some((file) => file.id === pick.caseId) ? pick : fallback;
  const same = (a: DocRequest | null, b: DocRequest) => !!a && a.caseId === b.caseId && a.kind === b.kind && a.code === b.code && a.title === b.title;
  const split = useSplitPane();

  return (
    <Shell locale={locale}>
      <div
        ref={split.splitRef}
        className={`dk-page vt-split${active ? " vt-resize" : ""}`}
        data-open={active ? "true" : "false"}
        style={active ? { ["--pane" as string]: `${split.pane}px` } : undefined}
      >
        <div className="vt-list">
          <DataView
            locale={locale}
            title={tx(locale, "Case Vault", "خزينة الملفات")}
            subtitle={tx(locale, "Closed files with every document issued on them. Pick a document to preview it.", "ملفات مغلقة مع كل المستندات الصادرة فيها. اختر مستنداً لمعاينته.")}
            icon={FolderLock}
            views={["list"]}
            rows={rows}
            rowKey={(file) => file.id}
            onOpen={(file) => setPick(awardOf(file))}
            exportName="sulh-vault"
            search={(file) => [file.caseNumber, file.customer, file.batch].join(" ")}
            columns={[
              {
                key: "case",
                label: tx(locale, "Case", "القضية"),
                value: (file) => file.caseNumber,
                render: (file) => (
                  <span className="vt-case" data-on={active?.caseId === file.id}>
                    {file.caseNumber}
                  </span>
                ),
              },
              { key: "customer", label: tx(locale, "Customer", "العميل"), value: (file) => file.customer },
              { key: "batch", label: tx(locale, "Batch", "الدفعة"), value: (file) => file.batch, optional: true },
              {
                key: "docs",
                label: tx(locale, "Documents", "المستندات"),
                value: (file) => caseDocuments(file).length,
                render: (file) => (
                  <span className="vt-count">
                    <FileText size={12} /> {caseDocuments(file).length}
                  </span>
                ),
              },
            ]}
            groups={[{ key: "batch", label: tx(locale, "Batch", "الدفعة"), value: (file) => file.batch }]}
          />
        </div>
        {active ? (
          <SplitBar
            pane={split.pane}
            label={tx(locale, "Resize the vault panel", "تغيير عرض لوحة الخزينة")}
            onDrag={split.dragPane}
            onResize={split.resizePane}
          />
        ) : null}
        <VaultPreview locale={locale} request={active} onPick={setPick} same={same} />
      </div>
    </Shell>
  );
}

function VaultPreview({
  locale,
  request,
  onPick,
  same,
}: {
  locale: Locale;
  request: DocRequest | null;
  onPick: (request: DocRequest) => void;
  same: (a: DocRequest | null, b: DocRequest) => boolean;
}) {
  const registry = useRegistry();
  const { file, url, failed, name } = usePdf(request);

  if (!request || !file) {
    return (
      <aside className="vt-preview">
        <div className="ml-placeholder">
          <FolderLock size={40} />
          {tx(locale, "Closed cases appear here once they are locked.", "تظهر القضايا المغلقة هنا بعد قفلها.")}
        </div>
      </aside>
    );
  }

  return (
    <aside className="vt-preview">
      <header>
        <div>
          <b>{file.caseNumber}</b>
          <small>
            {file.customer} · {file.lender}
          </small>
        </div>
        <div className="ml-actions">
          <Link href={localePath(locale, `/workspace/matters/${file.id}`)} className="dk-btn" title={tx(locale, "Open case", "فتح القضية")}>
            <ExternalLink size={14} />
          </Link>
          <button type="button" className="dk-btn" title={tx(locale, "Full screen", "ملء الشاشة")} onClick={() => registry.openDoc(request)}>
            <Maximize2 size={14} />
          </button>
          {url ? (
            <a className="dk-btn" href={url} download={name} title={tx(locale, "Download", "تنزيل")}>
              <Download size={14} />
            </a>
          ) : null}
          {registry.can("mail") ? (
            <button
              type="button"
              className="dk-btn solid"
              onClick={() =>
                registry.openCompose({
                  to: file.email,
                  subject: `${request.title} | Case ${file.caseNumber}`,
                  caseId: file.id,
                  docs: [request],
                  body: `Dear ${file.customer},\n\nPlease find attached the ${request.title.toLowerCase()} in case ${file.caseNumber}.\n\nRegards,\n${registry.viewer?.name ?? ""}`,
                })
              }
            >
              <Mail size={14} /> {tx(locale, "Email", "بريد")}
            </button>
          ) : null}
        </div>
      </header>
      <nav className="vt-tabs">
        {caseDocuments(file).map((doc) => (
          <button key={`${doc.kind}-${doc.code ?? ""}-${doc.title}`} type="button" data-on={same(request, doc)} onClick={() => onPick(doc)}>
            <FileText size={12} /> {doc.title}
          </button>
        ))}
      </nav>
      <div className="vt-frame">
        {url ? (
          <iframe key={url} src={`${url}#toolbar=0&navpanes=0&view=FitH`} title={request.title} />
        ) : failed ? (
          <div className="ml-placeholder">{tx(locale, "This document could not be generated.", "تعذّر إنشاء هذا المستند.")}</div>
        ) : (
          <div className="ml-placeholder">
            <RefreshCw size={22} className="ml-spin" />
            {tx(locale, "Preparing PDF…", "جارٍ تجهيز الملف…")}
          </div>
        )}
      </div>
    </aside>
  );
}

type ChargeRow = { file: CaseFile; charge: Charge; index: number };

const chargeColor: Record<Charge["status"], string> = { unbilled: "#94a3b8", invoiced: "#d97706", paid: "#0f766e" };

export function BillingScreen({ locale }: { locale: Locale }) {
  const { cases } = useRegistry();
  const names = milestoneName[locale];
  const rows: ChargeRow[] = cases.flatMap((file) => file.charges.map((charge, index) => ({ file, charge, index })));
  const [openId, setOpenId] = useState<string | null>(null);
  const active = rows.find((row) => `${row.file.id}-${row.index}` === openId) ?? null;
  const split = useSplitPane();
  const word = (status: Charge["status"]) =>
    status === "paid" ? tx(locale, "Paid", "مدفوع") : status === "invoiced" ? tx(locale, "Invoiced", "مفوتر") : tx(locale, "Unbilled", "غير مفوتر");

  return (
    <Shell locale={locale}>
      <div
        ref={split.splitRef}
        className={`dk-page vt-split${active ? " vt-resize" : ""}`}
        data-open={active ? "true" : "false"}
        style={active ? { ["--pane" as string]: `${split.pane}px` } : undefined}
      >
        <div className="vt-list">
        <DataView
          locale={locale}
          title={tx(locale, "Billing", "الفوترة")}
          subtitle={tx(locale, "Select a charge to open it and the invoice.", "اختر رسماً لفتحه والفاتورة.")}
          icon={Landmark}
          rows={rows}
          rowKey={(row) => `${row.file.id}-${row.index}`}
          onOpen={(row) => setOpenId(`${row.file.id}-${row.index}`)}
          exportName="sulh-charges"
          search={(row) => [billNo(row.file.id, row.index), row.file.caseNumber, row.file.customer, row.file.lender, row.charge.label].join(" ")}
          columns={[
            {
              key: "bill",
              label: tx(locale, "Bill no.", "رقم الفاتورة"),
              value: (row) => billNo(row.file.id, row.index),
              render: (row) => <RecordNo value={billNo(row.file.id, row.index)} onOpen={() => setOpenId(`${row.file.id}-${row.index}`)} />,
            },
            { key: "customer", label: tx(locale, "Customer", "العميل"), value: (row) => row.file.customer, optional: true },
            { key: "lender", label: tx(locale, "Lender", "الممول"), value: (row) => row.file.lender },
            { key: "charge", label: tx(locale, "Charge", "الرسم"), value: (row) => row.charge.label },
            {
              key: "stage",
              label: tx(locale, "Stage", "المرحلة"),
              value: (row) => MILESTONES.indexOf(row.charge.milestone),
              render: (row) => <StagePill code={row.charge.milestone} locale={locale} />,
            },
            {
              key: "status",
              label: tx(locale, "Status", "الحالة"),
              value: (row) => row.charge.status,
              render: (row) => (
                <span className="dk-status" style={{ color: chargeColor[row.charge.status], background: `${chargeColor[row.charge.status]}14` }}>
                  {row.charge.status === "paid" ? (
                    <CircleCheck size={12} />
                  ) : row.charge.status === "invoiced" ? (
                    <Receipt size={12} />
                  ) : (
                    <CircleDashed size={12} />
                  )}
                  {word(row.charge.status)}
                </span>
              ),
            },
            { key: "amount", label: tx(locale, "Amount", "المبلغ"), value: (row) => row.charge.amount, money: true, sum: true },
            {
              key: "invoice",
              label: tx(locale, "Invoice", "الفاتورة"),
              value: () => "",
              render: (row) => <DocButton request={{ caseId: row.file.id, kind: "invoice", title: "Invoice" }} />,
            },
          ]}
          filters={(["unbilled", "invoiced", "paid"] as const).map((status) => ({
            key: status,
            label: word(status),
            group: "status",
            test: (row: ChargeRow) => row.charge.status === status,
          }))}
          groups={[
            {
              key: "status",
              label: tx(locale, "Status", "الحالة"),
              value: (row) => word(row.charge.status),
              order: (["unbilled", "invoiced", "paid"] as const).map(word),
              color: (value) => chargeColor[(["unbilled", "invoiced", "paid"] as const).find((status) => word(status) === value) ?? "unbilled"],
            },
            { key: "lender", label: tx(locale, "Lender", "الممول"), value: (row) => row.file.lender },
            { key: "case", label: tx(locale, "Case", "القضية"), value: (row) => row.file.caseNumber },
            { key: "stage", label: tx(locale, "Stage", "المرحلة"), value: (row) => names[row.charge.milestone] },
            {
              key: "type",
              label: tx(locale, "Charge type", "نوع الرسم"),
              value: (row) => (/post/i.test(row.charge.label) ? tx(locale, "Postal", "بريد") : tx(locale, "Arbitration fee", "رسم التحكيم")),
            },
          ]}
          measures={[{ key: "amount", label: tx(locale, "Amount", "المبلغ"), value: (row) => row.charge.amount, money: true }]}
          kanban={{
            group: "status",
            card: (row) => (
              <div className="ui-kcard">
                <div className="ui-kcard-top">
                  <b>{row.charge.label}</b>
                </div>
                <small>
                  {billNo(row.file.id, row.index)} · {row.file.lender}
                </small>
                <div className="ui-kcard-foot">
                  <strong>{formatMoney(row.charge.amount)}</strong>
                  <DocButton request={{ caseId: row.file.id, kind: "invoice", title: "Invoice" }} />
                </div>
              </div>
            ),
          }}
        />
        </div>
        {active ? (
          <SplitBar
            pane={split.pane}
            label={tx(locale, "Resize the billing panel", "تغيير عرض لوحة الفوترة")}
            onDrag={split.dragPane}
            onResize={split.resizePane}
          />
        ) : null}
        <RecordPane
          key={openId ?? "none"}
          locale={locale}
          file={active?.file ?? null}
          request={active ? { caseId: active.file.id, kind: "invoice", title: "Invoice" } : null}
          kicker={active ? billNo(active.file.id, active.index) : ""}
          reference={active?.charge.label}
          empty={tx(locale, "Select a charge to see it and the invoice.", "اختر رسماً لعرضه والفاتورة.")}
          facts={
            active
              ? [
                  [tx(locale, "Case", "القضية"), active.file.caseNumber],
                  [tx(locale, "Stage", "المرحلة"), names[active.charge.milestone]],
                  [tx(locale, "Amount", "المبلغ"), formatMoney(active.charge.amount)],
                  [tx(locale, "Status", "الحالة"), word(active.charge.status)],
                  [tx(locale, "Lender", "الممول"), active.file.lender],
                  [tx(locale, "Customer", "العميل"), active.file.customer],
                ]
              : []
          }
          docs={active ? [{ caseId: active.file.id, kind: "invoice", title: "Invoice" }] : []}
        />
      </div>
    </Shell>
  );
}

function PdfMark() {
  return (
    <svg className="dk-pdf" width="15" height="16" viewBox="0 0 15 16" aria-hidden="true">
      <path fill="#E5252A" d="M1.2 1.2C1.2.5 1.7 0 2.4 0h6.2L13.8 5.2v9.6c0 .7-.5 1.2-1.2 1.2H2.4c-.7 0-1.2-.5-1.2-1.2V1.2z" />
      <path fill="#B71C1C" d="M8.6 0v4c0 .7.5 1.2 1.2 1.2h4L8.6 0z" />
      <path fill="#fff" d="M3.15 11.55V8.7h1.55c.78 0 1.22.4 1.22 1.02 0 .64-.46 1.04-1.24 1.04H3.9v.79H3.15zm.75-.75h.72c.38 0 .58-.16.58-.42s-.2-.4-.58-.4h-.72v.82zM6.35 11.55V8.7h1.62c.9 0 1.48.58 1.48 1.42 0 .86-.58 1.43-1.48 1.43H6.35zm.75-.72h.8c.48 0 .76-.28.76-.71 0-.42-.28-.7-.76-.7h-.8v1.41zM10.05 11.55V8.7h2.55v.68h-1.8v.55h1.62v.64h-1.62v.98h-.75z" />
    </svg>
  );
}

function DocButton({ request, label }: { request: DocRequest; label?: string }) {
  const { openDoc } = useRegistry();
  return (
    <button type="button" className="dk-doc" onClick={() => openDoc(request)}>
      <PdfMark />
      {label ?? "PDF"}
    </button>
  );
}

const podIcon: Record<Pod, LucideIcon> = { done: CircleCheck, pending: Hourglass, returned: PackageX, na: CircleDashed };

function Status({ pod, locale, compact }: { pod: Pod; locale: Locale; compact?: boolean }) {
  const Icon = podIcon[pod];
  return (
    <span className={`dk-status ${pod}`} title={podWord(locale, pod)}>
      <Icon size={12} strokeWidth={2.2} />
      {compact ? null : podWord(locale, pod)}
    </span>
  );
}

function Outcome({ value }: { value: string }) {
  const listed = value === "Listed";
  return (
    <span className={`dk-status ${listed ? "pending" : "done"}`}>
      {listed ? <CalendarClock size={12} /> : <Gavel size={12} />}
      {value || "—"}
    </span>
  );
}

type Tab = "notices" | "hearings" | "interim" | "awards" | "charges" | "files";

function podWord(locale: Locale, pod: Pod) {
  if (pod === "done") return tx(locale, "Delivered", "تم التسليم");
  if (pod === "returned") return tx(locale, "Returned", "مرتجع");
  if (pod === "pending") return tx(locale, "Awaiting POD", "بانتظار الإثبات");
  return tx(locale, "Not reached", "لم تُبلغ");
}

function podClass(pod: Pod) {
  if (pod === "done") return "done";
  if (pod === "returned") return "returned";
  if (pod === "pending") return "wait";
  return "idle";
}

function AppointNote({ file, locale }: { file: CaseFile; locale: Locale }) {
  const issued = reached(file, "notice_1");
  const path = localePath(locale, `/appoint/${file.id}`);
  const [copied, setCopied] = useState(false);
  if (!issued) return null;
  const label = copied ? tx(locale, "Copied", "تم النسخ") : tx(locale, "Copy appoint link", "نسخ رابط التعيين");
  return (
    <button
      type="button"
      className="dk-btn"
      aria-label={label}
      title={label}
      onClick={() => {
        const url = `${window.location.origin}${path}`;
        void navigator.clipboard.writeText(url).then(() => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1600);
        });
      }}
    >
      <QrCode size={14} />
    </button>
  );
}

function StaffPick({
  label,
  value,
  people,
  editable,
  empty,
  onChange,
}: {
  label: string;
  value: string;
  people: { id: string; name: string }[];
  editable: boolean;
  empty: string;
  onChange: (name: string) => void;
}) {
  const options = people.some((person) => person.name === value) || !value ? people : [{ id: value, name: value }, ...people];
  return (
    <label>
      {label}
      {editable ? (
        <select value={value} onChange={(event) => onChange(event.target.value)}>
          <option value="">{empty}</option>
          {options.map((person) => (
            <option key={person.id} value={person.name}>
              {person.name}
            </option>
          ))}
        </select>
      ) : (
        <strong>{value || empty}</strong>
      )}
    </label>
  );
}

function sittingReady(line: HearingLine | undefined) {
  if (!line) return false;
  const timed = Boolean(line.when && line.when !== "—" && line.when !== "–");
  return timed && (line.outcome === "Listed" || line.outcome === "Heard");
}

/** The PDF belongs to an order the arbitrator has already passed, not to a sitting that is only listed. */
function passedOrder(file: CaseFile, line: HearingLine): DocRequest | null {
  if (line.outcome !== "Heard") return null;
  const later = file.hearings.some((item) => item.outcome === "Heard" && MILESTONES.indexOf(item.code) > MILESTONES.indexOf(line.code));
  const award = file.awards[0];
  if (!later && award && award.pod !== "na") return { caseId: file.id, kind: "award", code: "award", title: award.title || "Final award" };
  const interim = [...file.interim].reverse().find((item) => item.pod !== "na");
  if (interim) return { caseId: file.id, kind: "interim", title: interim.title };
  return null;
}

function hearingConducted(file: CaseFile, code: MilestoneCode) {
  const line = file.hearings.find((item) => item.code === code);
  if (line?.outcome === "Heard") return true;
  return MILESTONES.indexOf(file.milestone) > MILESTONES.indexOf(code);
}

type FlowNode = { key: string; label: string; title?: string; state: "" | "done" | "on" | "held"; icon: LucideIcon };

/** The case bar shows the same phases as the dashboard. The workflow popup keeps every stage. */
function phaseTimeline(nodes: FlowNode[], locale: Locale): FlowNode[] {
  let last = PHASE_RULES[0].id;
  const buckets = new Map<string, FlowNode[]>();
  for (const node of nodes) {
    const rule = stepPhase(node.title ?? "") ?? stepPhase(node.label);
    const id = rule?.id ?? last;
    if (rule) last = rule.id;
    const list = buckets.get(id) ?? [];
    list.push(node);
    buckets.set(id, list);
  }
  const ordered = PHASE_RULES.filter((rule) => buckets.has(rule.id));
  const onAt = ordered.findIndex((rule) => buckets.get(rule.id)!.some((node) => node.state === "on"));
  return ordered.map((rule, index) => {
    const items = buckets.get(rule.id)!;
    const on = items.some((node) => node.state === "on");
    const done = !on && (onAt >= 0 ? index < onAt : items.every((node) => node.state === "done" || node.state === "held"));
    const here = items.find((node) => node.state === "on");
    const label = locale === "ar" ? rule.ar : rule.en;
    return {
      key: rule.id,
      label,
      title: here ? `${label} · ${here.label}` : label,
      state: on ? "on" : done ? "done" : "",
      icon: done ? Check : on ? ListTodo : CircleDashed,
    };
  });
}

function fastNoticeJump(file: CaseFile) {
  if (file.appointment !== "claimant") return false;
  const jumps = file.activity.filter((item) => item.at && /^Moved from Notice [123] to /.test(item.text));
  const times = jumps.map((item) => Date.parse(item.at ?? "")).filter((value) => !Number.isNaN(value));
  return times.length >= 2 && Math.max(...times) - Math.min(...times) <= 5000;
}

/** Notice 1 is the ordinary first notice. Notice 2 and 3 appear only while they are being sent, or after a real move onto them. */
function noticeOnLine(file: CaseFile, code: NoticeLine["code"]) {
  if ((file.skipped ?? []).includes(code)) return false;
  const line = file.notices.find((item) => item.code === code);
  const sent = Boolean(line?.sent);
  if (code === "notice_1") return sent || file.milestone === code;
  if (fastNoticeJump(file)) return false;
  const stillNotifying = file.milestone === "notice_2" || file.milestone === "notice_3";
  if (stillNotifying && MILESTONES.indexOf(file.milestone) >= MILESTONES.indexOf(code)) return true;
  if (!sent) return false;
  const label = milestoneName.en[code];
  return file.activity.some(
    (item) => item.text.startsWith(`Moved from ${label} to `) || (item.text.startsWith("Moved from ") && item.text.includes(`to ${label}`)),
  );
}

/** Hearing 2 and 3 join the line only when that sitting is the current stage, was scheduled, or was actually held. */
function laterHearingOnLine(file: CaseFile, code: "hearing_2" | "hearing_3") {
  if ((file.skipped ?? []).includes(code)) return false;
  const line = file.hearings.find((item) => item.code === code);
  if (!line) return false;
  if (file.milestone === code) return true;
  if (code === "hearing_2" && file.milestone === "hearing_3") return true;
  const label = milestoneName.en[code];
  const moved = file.activity.some((item) => item.text.includes(`to ${label}`));
  if (moved && (line.outcome === "Listed" || line.outcome === "Heard")) return true;
  return line.outcome === "Listed" && MILESTONES.indexOf(file.milestone) < MILESTONES.indexOf(code);
}

function interimIssued(file: CaseFile) {
  return file.interim.some((line) => line.pod !== "na");
}

/** Hearings only. The next sitting appears after an interim order has been sent; the award can be passed from any hearing. */
function flowNodes(file: CaseFile, locale: Locale): FlowNode[] {
  const names = milestoneName[locale];
  const stage = (code: MilestoneCode, label = names[code]): FlowNode => {
    const hearing = code.startsWith("hearing");
    const held = hearing && hearingConducted(file, code);
    const at = MILESTONES.indexOf(code);
    const index = MILESTONES.indexOf(file.milestone);
    const state = held ? "held" : index === at ? "on" : index > at ? "done" : "";
    return { key: code, label, state, icon: state === "held" || state === "done" ? Check : stageIcon[code] };
  };
  const nodes: FlowNode[] = [stage("commencement")];
  for (const code of ["notice_1", "notice_2", "notice_3"] as const) {
    if (noticeOnLine(file, code)) nodes.push(stage(code));
  }
  nodes.push(stage("hearing_1"));
  if (interimIssued(file) && laterHearingOnLine(file, "hearing_2")) nodes.push(stage("hearing_2"));
  if (interimIssued(file) && laterHearingOnLine(file, "hearing_3")) nodes.push(stage("hearing_3"));
  nodes.push(stage("award", names.award));
  return nodes;
}

function stagePaper(node: BpmnNode): { en: string; ar: string; category: UploadCategory } | null {
  if (/scrutin|review/i.test(node.name)) return null;
  if (/disclos/i.test(node.name)) return { en: "Section 12 disclosure", ar: "إفصاح المادة 12", category: "Pleading" };
  if (node.kind !== "task" || !/\b(upload|file)\b/i.test(node.name)) return null;
  if (/loan|upload case/i.test(node.name)) return { en: "Case and loan documents", ar: "مستندات القضية والقرض", category: "Statement of account" };
  if (/statement of claim|\bsoc\b/i.test(node.name)) return { en: "Statement of claim and interim application", ar: "صحيفة الدعوى والطلب المؤقت", category: "Pleading" };
  if (/evidence|affidavit/i.test(node.name)) return { en: "Evidence affidavit", ar: "إقرار البيّنة", category: "Evidence" };
  return { en: node.name, ar: node.name, category: "Other" };
}

function CaseTodo({ locale, file, node, diagram }: { locale: Locale; file: CaseFile; node: BpmnNode; diagram: ReturnType<typeof parseBpmn> }) {
  const registry = useRegistry();
  const { askConfirm, dialog } = useFlowConfirm();
  const [error, setError] = useState("");
  const outs = sequenceFrom(diagram, node.id);
  const paper = stagePaper(node);
  const uploaded = (file.files ?? []).filter((item) => item.flowNodeId === node.id);
  const system = node.kind === "timer" || node.kind === "send" || node.role === "platform";
  const decide = outs.length > 1;
  const review = /scrutin|review/i.test(node.name);
  const stageDoc = stageDocument(node.name);
  const mode = decide || review ? "decide" : paper ? "you" : system ? "system" : "you";

  async function onFile(list: FileList | null) {
    const items = list ? Array.from(list) : [];
    const slot = paper ?? (review ? { category: "Other" as UploadCategory } : null);
    if (!items.length || !slot) return;
    setError("");
    const tooBig = items.filter((item) => item.size > MAX_FILE);
    if (tooBig.length) setError(tx(locale, `Skipped ${tooBig.map((item) => item.name).join(", ")}: over 15 MB.`, `تم تخطي ${tooBig.map((item) => item.name).join("، ")}: أكبر من 15 ميغابايت.`));
    for (const item of items.filter((fileItem) => fileItem.size <= MAX_FILE)) {
      const id = `f-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      try {
        await putBlob(id, item);
        registry.addUpload(file.id, {
          id,
          name: item.name,
          size: item.size,
          type: item.type || "application/octet-stream",
          category: slot.category,
          note: node.name,
          uploadedBy: registry.viewer?.name ?? "Registry",
          uploadedAt: new Date().toLocaleString(locale === "ar" ? "ar-AE" : "en-GB", { dateStyle: "medium", timeStyle: "short" }),
          flowNodeId: node.id,
        });
      } catch {
        setError(tx(locale, "The browser refused to store this file.", "رفض المتصفح حفظ هذا الملف."));
      }
    }
  }

  const label = review
    ? tx(locale, "Approve or reject", "اعتماد أو رفض")
    : decide
      ? tx(locale, "Decide", "قرار")
      : paper && /disclos/i.test(node.name)
        ? tx(locale, "You do this", "عليك التنفيذ")
      : paper
        ? tx(locale, "You upload", "ارفع أنت")
      : node.kind === "timer"
        ? tx(locale, "Waiting", "انتظار")
        : system
          ? tx(locale, "System", "النظام")
          : tx(locale, "You do this", "عليك التنفيذ");
  const roleName =
    node.role === "case_manager"
      ? tx(locale, "Case Manager", "مدير القضية")
      : node.role === "arbitrator"
        ? tx(locale, "Arbitrator", "المحكم")
        : node.role === "lender"
          ? tx(locale, "Lender", "الممول")
          : node.role === "customer"
            ? tx(locale, "Customer", "العميل")
            : node.role === "platform"
              ? tx(locale, "ODR Platform", "منصة التسوية")
              : node.role === "finance"
                ? tx(locale, "Finance", "المالية")
                : node.role === "admin"
                  ? tx(locale, "Administrator", "مسؤول النظام")
                  : tx(locale, "Workflow", "مسار العمل");
  const personRaw = pendingPerson(file, node.role, registry.users);
  const person = personRaw === "System" ? tx(locale, "System", "النظام") : personRaw || tx(locale, "Unassigned", "غير معيّن");
  const phone = node.role === "customer" ? file.phone : node.role === "platform" ? "" : registry.users.find((item) => item.name === personRaw)?.phone ?? "";
  const meeting = /conduct hearing/i.test(node.name) ? (/hearing\s*3/i.test(node.name) ? "hearing_3" : /hearing\s*2/i.test(node.name) ? "hearing_2" : "hearing_1") : null;

  function move(title: string, body: string, run: () => void, yes?: string) {
    askConfirm({ title, body, yes, run });
  }

  return (
    <>
    <div className="cf-todo" data-mode={mode}>
      <div className="cf-todo-main">
        <div className="cf-todo-copy">
          <span>{label}</span>
          <strong>{plainName(node.name)}</strong>
        </div>
        <p className="cf-who">
          <span>{tx(locale, "Pending with", "معلّق لدى")}</span>
          <RoleMark name={roleName} />
          <b data-quiet={personRaw ? "false" : "true"}>{person}</b>
          {phone ? <a href={`tel:${phone.replace(/[^\d+]/g, "")}`}>{phone}</a> : null}
        </p>
        {uploaded.length ? <p className="cf-got">{tx(locale, `${uploaded.map((item) => item.name).join(", ")} on the case.`, `${uploaded.map((item) => item.name).join("، ")} على القضية.`)}</p> : null}
        {error ? <p className="cf-got" data-bad="true">{error}</p> : null}
      </div>
      {registry.can("demo") || meeting || stageDoc ? (
        <span className="cf-choices">
          {stageDoc ? (
            <button
              type="button"
              className="dk-btn view"
              onClick={() =>
                registry.openDoc({
                  caseId: file.id,
                  kind: stageDoc.kind,
                  code: stageDoc.kind === "interim" ? undefined : stageDoc.code,
                  title: stageDoc.title,
                })
              }
            >
              <FileText size={15} />
              {stageDoc.kind === "award"
                ? tx(locale, "View award", "عرض الحكم")
                : stageDoc.kind === "interim"
                  ? tx(locale, "View order", "عرض الأمر")
                  : tx(locale, "View notice", "عرض الإخطار")}
            </button>
          ) : null}
          {meeting ? <JoinMenu locale={locale} caseId={file.id} code={meeting} /> : null}
          {registry.can("demo") ? (
            decide ? (
            [...outs]
              .sort((a, b) => (choiceWord(a.name).word === "yes" ? 0 : choiceWord(a.name).word === "no" ? 1 : 2) - (choiceWord(b.name).word === "yes" ? 0 : choiceWord(b.name).word === "no" ? 1 : 2))
              .map((edge) => {
                const choice = choiceWord(edge.name);
                const word = review
                  ? choice.word === "yes"
                    ? tx(locale, "Approve", "اعتماد")
                    : choice.word === "no"
                      ? tx(locale, "Reject", "رفض")
                      : edge.name || tx(locale, "Continue", "متابعة")
                  : choice.word === "yes"
                    ? tx(locale, "Yes", "نعم")
                    : choice.word === "no"
                      ? tx(locale, "No", "لا")
                      : edge.name || tx(locale, "Continue", "متابعة");
                return (
                  <button
                    key={edge.id}
                    type="button"
                    className="dk-btn"
                    data-choice={choice.word}
                    title={choice.detail || word}
                    onClick={() =>
                      move(
                        tx(locale, `${word}?`, `${word}؟`),
                        tx(locale, "This choice is saved on the case and the workflow moves on. A file is not required.", "يُحفظ هذا الاختيار على القضية وينتقل مسار العمل. الملف غير إلزامي."),
                        () => registry.stepFlow(file.id, edge.id),
                        word,
                      )
                    }
                  >
                    {choice.word === "yes" ? <Check size={14} /> : choice.word === "no" ? <X size={14} /> : null}
                    <b>{word}</b>
                    {choice.detail ? <span>{choice.detail}</span> : null}
                  </button>
                );
              })
          ) : review ? (
            <>
              <label className="dk-btn">
                <Upload size={14} /> {uploaded.length ? tx(locale, "Add files", "إضافة ملفات") : tx(locale, "Add a file", "أضف ملفاً")}
                <input type="file" multiple hidden onChange={(event) => { void onFile(event.target.files); event.target.value = ""; }} />
              </label>
              <button
                type="button"
                className="dk-btn"
                data-choice="yes"
                onClick={() =>
                  move(
                    tx(locale, "Approve this stage?", "اعتماد هذه المرحلة؟"),
                    tx(locale, "The case is approved and moves on. A file is not required.", "تُعتمد القضية وتنتقل. الملف غير إلزامي."),
                    () => registry.completeStep(file.id, { log: tx(locale, `Case file approved${uploaded.length ? ` (${uploaded.map((item) => item.name).join(", ")})` : ""}.`, `اعتُمد ملف القضية${uploaded.length ? ` (${uploaded.map((item) => item.name).join("، ")})` : ""}.`), choice: "yes" }),
                    tx(locale, "Approve", "اعتماد"),
                  )
                }
              >
                <Check size={14} />
                <b>{tx(locale, "Approve", "اعتماد")}</b>
              </button>
              <button
                type="button"
                className="dk-btn"
                data-choice="no"
                onClick={() =>
                  move(
                    tx(locale, "Reject this stage?", "رفض هذه المرحلة؟"),
                    tx(locale, "The case is sent back for correction. A file is not required.", "تُعاد القضية للتصحيح. الملف غير إلزامي."),
                    () => registry.completeStep(file.id, { log: tx(locale, "Case file rejected and returned for correction.", "رُفض ملف القضية وأُعيد للتصحيح."), choice: "no" }),
                    tx(locale, "Reject", "رفض"),
                  )
                }
              >
                <X size={14} />
                <b>{tx(locale, "Reject", "رفض")}</b>
              </button>
            </>
          ) : paper ? (
            <>
              <label className="dk-btn">
                <Upload size={14} /> {uploaded.length ? tx(locale, "Add files", "إضافة ملفات") : /disclos/i.test(node.name) ? tx(locale, "Upload disclosure", "رفع الإفصاح") : tx(locale, "Upload files", "رفع ملفات")}
                <input type="file" multiple hidden onChange={(event) => { void onFile(event.target.files); event.target.value = ""; }} />
              </label>
              <button
                type="button"
                className="dk-btn solid"
                onClick={() =>
                  move(
                    /disclos/i.test(node.name) ? tx(locale, "Mark this stage done?", "تعليم هذه المرحلة كمكتملة؟") : tx(locale, "Submit this stage?", "إرسال هذه المرحلة؟"),
                    uploaded.length
                      ? tx(locale, "The uploaded files stay on the case and the workflow moves on.", "تبقى الملفات على القضية وينتقل مسار العمل.")
                      : tx(locale, "No file was added. The case still moves on.", "لم يُضف ملف. تنتقل القضية رغم ذلك."),
                    () => registry.stepFlow(file.id),
                    /disclos/i.test(node.name) ? tx(locale, "Done", "تم") : tx(locale, "Submit", "إرسال"),
                  )
                }
              >
                {/disclos/i.test(node.name) ? tx(locale, "Done", "تم") : tx(locale, "Submit this stage", "إرسال هذه المرحلة")}
              </button>
            </>
          ) : node.kind === "timer" ? (
            <button
              type="button"
              className="dk-btn"
              onClick={() =>
                move(
                  tx(locale, "Move on now?", "التقدم الآن؟"),
                  tx(locale, "The wait ends and the case moves to the next stage.", "تنتهي المهلة وتنتقل القضية إلى المرحلة التالية."),
                  () => registry.stepFlow(file.id),
                  tx(locale, "Move on", "تقدم"),
                )
              }
            >
              {tx(locale, "Move on now", "التقدم الآن")}
            </button>
          ) : (
            <button
              type="button"
              className="dk-btn solid"
              onClick={() =>
                move(
                  node.kind === "send" ? tx(locale, "Send this now?", "الإرسال الآن؟") : tx(locale, "Mark this stage done?", "تعليم هذه المرحلة كمكتملة؟"),
                  tx(locale, "This is saved on the case and the workflow moves on.", "يُحفظ هذا على القضية وينتقل مسار العمل."),
                  () => registry.stepFlow(file.id),
                  node.kind === "send" ? tx(locale, "Send", "أرسل") : tx(locale, "Done", "تم"),
                )
              }
            >
              {node.kind === "send" ? tx(locale, "Send now", "أرسل الآن") : tx(locale, "Done", "تم")}
            </button>
          )
          ) : null}
        </span>
      ) : null}
    </div>
    {dialog}
    </>
  );
}

function Facts({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="cf-grid">
      {rows.map(([label, value]) => (
        <span key={label} style={{ display: "contents" }}>
          <dt>{label}</dt>
          <dd>{value || "—"}</dd>
        </span>
      ))}
    </dl>
  );
}

export function MatterScreen({ locale, id, pane, onClose }: { locale: Locale; id: string; pane?: boolean; onClose?: () => void }) {
  const registry = useRegistry();
  const file = registry.cases.find((item) => item.id === id);
  const [tab, setTab] = useState<Tab>("notices");
  const [detail, setDetail] = useState<"parties" | "proceedings" | null>(null);
  const [flowOpen, setFlowOpen] = useState(false);
  const { askConfirm, dialog } = useFlowConfirm();
  const names = milestoneName[locale];
  const { refreshCase } = registry;
  // on real data the list carries no history, so the open case is read in full
  useEffect(() => refreshCase(id), [id, refreshCase]);

  if (!file) {
    return (
      <Shell locale={locale}>
        <div className="dk-page">
          <p>{tx(locale, "This case is not in the sample registry.", "هذه القضية ليست في القلم التجريبي.")}</p>
        </div>
      </Shell>
    );
  }

  const index = MILESTONES.indexOf(file.milestone);
  const blank = tx(locale, "Not assigned", "غير معيّن");
  const deliveries = [
    {
      title: names.notice_1,
      icon: Mail,
      pod: file.notices[0]?.pod ?? "na",
      detail:
        file.notices[0]?.pod === "na"
          ? tx(locale, "Notice not issued", "لم يصدر الإخطار")
          : [file.notices[0]?.mode, file.notices[0]?.slip].filter(Boolean).join(" · "),
      doc: { kind: "notice", code: "notice_1", title: "Notice 1" },
    },
    {
      title: tx(locale, "Interim order 1", "الأمر المؤقت 1"),
      icon: Scale,
      pod: file.interim[0]?.pod ?? "na",
      detail: file.interim[0]?.pod === "na" ? tx(locale, "Not issued", "لم يصدر") : file.interim[0]?.date,
      doc: { kind: "interim", title: "Interim order 1" },
    },
    {
      title: names.award,
      icon: AwardIcon,
      pod: file.awards[0]?.pod ?? "na",
      detail:
        file.awards[0]?.pod === "na"
          ? tx(locale, "Award not issued", "لم يصدر الحكم")
          : [file.awards[0]?.title, file.awards[0]?.slip].filter(Boolean).join(" · "),
      doc: { kind: "award", code: "award", title: "Final award" },
    },
  ] as const;

  const tabs: [Tab, string, LucideIcon, number][] = [
    ["notices", tx(locale, "Notices", "الإخطارات"), Mail, file.notices.filter((line) => line.sent).length],
    ["hearings", tx(locale, "Hearings", "الجلسات"), Gavel, file.hearings.filter((line) => sittingReady(line)).length],
    ["interim", tx(locale, "Interim orders", "أوامر مؤقتة"), Scale, file.interim.filter((line) => line.pod !== "na").length],
    ["awards", tx(locale, "Awards", "الأحكام"), AwardIcon, file.awards.filter((line) => line.pod !== "na").length],
    ["charges", tx(locale, "Charges", "الرسوم"), Receipt, file.charges.length],
    ["files", tx(locale, "Files", "الملفات"), Paperclip, file.files?.length ?? 0],
  ];

  const steps = runningSteps(registry.processes, registry.prefs.processId);
  const stageAt = steps.findIndex((step) => step.id === file.stageId);
  const customFlow = stageAt >= 0 && steps.some((step) => !isMilestoneStep(step.id));
  const storedFlow = registry.bpmn;
  let diagram: ReturnType<typeof parseBpmn> | null = null;
  if (storedFlow?.xml) {
    try {
      diagram = parseBpmn(storedFlow.xml, storedFlow.fileName);
    } catch {
      diagram = null;
    }
  }
  const stages = diagram ? flowStages(diagram) : [];
  const flowNode = diagram ? diagram.nodes.find((node) => node.id === file.flowNodeId) ?? diagram.nodes.find((node) => node.kind === "start") : undefined;
  const readyDoc = flowNode ? stageDocument(flowNode.name) : null;
  const papers: PaperSet = diagram && flowNode
    ? papersForCase(diagram, flowNode.id, file.flowVisited ?? [])
    : { notices: [], hearings: [], interim: false, award: false };
  const noticeLines = file.notices.filter((line) => line.sent || papers.notices.some((item) => item.code === line.code) || (readyDoc?.kind === "notice" && readyDoc.code === line.code));
  const hearingLines = file.hearings.filter((line) => sittingReady(line) || papers.hearings.includes(line.code));
  const interimLines = file.interim.filter((line) => line.pod !== "na" || papers.interim || readyDoc?.kind === "interim");
  const awardLines = file.awards.filter((line) => line.pod !== "na" || papers.award || readyDoc?.kind === "award");
  const focus = diagram ? stageFocus(diagram, stages, flowNode?.id) : undefined;
  const nextLabel =
    !diagram && !customFlow && file.milestone.startsWith("hearing") && registry.viewer?.role === "arbitrator"
      ? tx(locale, "Record hearing & continue", "تسجيل الجلسة والمتابعة")
      : tx(locale, "Next stage", "المرحلة التالية");
  const detailed: FlowNode[] = diagram
    ? stages.map((node) => {
        const on = node.id === flowNode?.id || (flowNode?.kind === "gateway" && node.id === focus);
        const done = !on && (file.flowVisited ?? []).includes(node.id);
        const state = on ? "on" : done ? "done" : "";
        const status = done ? tx(locale, "Done", "تم") : on ? tx(locale, "Now", "الآن") : tx(locale, "Pending", "معلّق");
        const here = on && flowNode?.kind === "gateway" ? plainName(flowNode.name) : plainName(node.name);
        return {
          key: node.id,
          label: stageLabel(node.name),
          title: `${status} · ${here}`,
          state,
          icon: done ? Check : on ? ListTodo : CircleDashed,
        };
      })
    : customFlow
      ? steps.map((step, at) => ({
          key: step.id,
          label: stepShort(step, at, registry.prefs.processId),
          title: step.name,
          state: at < stageAt ? "done" : at === stageAt ? "on" : "",
          icon: at < stageAt ? Check : stageIcon[shellCode(at, steps.length)],
        }))
      : flowNodes(file, locale);
  const nodes = diagram || customFlow ? phaseTimeline(detailed, locale) : detailed;
  const page = (
      <div className={pane ? "dk-page cf-pane-body" : "dk-page"}>
        <div className="cf-pin">
        <ol className={diagram ? "cf-flow cf-flow-open" : "cf-flow"} style={{ ["--steps" as string]: String(nodes.length) }} aria-label={tx(locale, "Case flow", "مسار القضية")}>
          {nodes.map((node) => (
            <li
              key={node.key}
              className={node.state}
              title={diagram ? tx(locale, `${node.title || node.label}. Open the workflow for every stage.`, `${node.title || node.label}. افتح مسار العمل لكل المراحل.`) : node.title || node.label}
              onClick={diagram ? () => setFlowOpen(true) : undefined}
            >
              <small>
                <node.icon size={12} strokeWidth={2.4} />
              </small>
              <b>{node.label}</b>
            </li>
          ))}
        </ol>
        {flowNode && flowNode.kind !== "end" && diagram ? <CaseTodo locale={locale} file={file} node={flowNode} diagram={diagram} /> : null}
        </div>
        <header className="cf-top">
          <div className="cf-id">
            {pane ? null : (
              <Link href={localePath(locale, "/workspace/matters")} className="dk-back">
                <ArrowLeft size={13} /> {tx(locale, "Cases", "القضايا")}
              </Link>
            )}
            <h1>
              <span className="cf-badge" style={{ ["--c" as string]: stageColor[file.milestone] }}>
                <Briefcase size={16} />
              </span>
              {file.caseNumber}
              {file.locked ? (
                <span className="dk-status done">
                  <Lock size={12} /> {tx(locale, "Closed", "مغلقة")}
                </span>
              ) : null}
            </h1>
          </div>
          <div className="cf-sidehead">
            <div className="cf-amounts">
              {(
                [
                  [tx(locale, "Financed amount", "المبلغ المموَّل"), file.financed, Landmark, "#1e40af"],
                  [tx(locale, "Current balance", "الرصيد الحالي"), file.pos, Wallet, "#0f766e"],
                  [tx(locale, "Claim amount", "مبلغ المطالبة"), file.claim, Scale, "#b45309"],
                ] as const
              ).map(([label, value, Icon, tone]) => (
                <article key={label} className="cf-amt" style={{ ["--tone" as string]: tone }}>
                  <i>
                    <Icon size={16} />
                  </i>
                  <div>
                    <span>{label}</span>
                    <strong>{formatMoney(value)}</strong>
                  </div>
                </article>
              ))}
            </div>
          </div>
          <div className="cf-actions">
            <div className="dk-tools">
              {pane ? (
                <Link href={localePath(locale, `/workspace/matters/${file.id}`)} className="dk-btn" aria-label={tx(locale, "Full page", "الصفحة الكاملة")}>
                  <ExternalLink size={14} />
                  <span>{tx(locale, "Full page", "الصفحة الكاملة")}</span>
                </Link>
              ) : null}
              {!file.locked ? (
                <button
                  type="button"
                  className="dk-btn"
                  aria-label={tx(locale, "Schedule", "جدولة")}
                  onClick={() => registry.openBooking(file.id, file.milestone.startsWith("hearing") ? (file.milestone as HearingLine["code"]) : "hearing_1")}
                >
                  <CalendarPlus size={14} />
                  <span>{tx(locale, "Schedule", "جدولة")}</span>
                </button>
              ) : null}
              <AppointNote file={file} locale={locale} />
              <button type="button" className="dk-btn" aria-label={tx(locale, "Workflow", "مسار العمل")} onClick={() => setFlowOpen(true)}>
                <Workflow size={14} />
                <span>{tx(locale, "Workflow", "مسار العمل")}</span>
              </button>
              <button type="button" className="dk-btn" aria-label={tx(locale, "Add task", "إضافة مهمة")} onClick={() => registry.openTask(file.id)}>
                <ListTodo size={14} />
                <span>{tx(locale, "Add task", "إضافة مهمة")}</span>
              </button>
              {file.milestone.startsWith("hearing") && sittingReady(file.hearings.find((line) => line.code === file.milestone)) ? (
                <JoinMenu locale={locale} caseId={file.id} code={file.milestone} />
              ) : null}
              {registry.can("mail") ? (
                <button
                  type="button"
                  className="dk-btn"
                  aria-label={tx(locale, "Email", "بريد")}
                  onClick={() => registry.openCompose({ to: file.email, subject: `Case ${file.caseNumber}`, caseId: file.id, body: `Dear ${file.customer},\n\n` })}
                >
                  <Mail size={14} />
                  <span>{tx(locale, "Email", "بريد")}</span>
                </button>
              ) : null}
              {registry.viewer?.role !== "arbitrator" ? (
                <button type="button" className="dk-btn" aria-label={tx(locale, "Invoice", "الفاتورة")} onClick={() => registry.openDoc({ caseId: file.id, kind: "invoice", title: "Invoice" })}>
                  <Receipt size={14} />
                  <span>{tx(locale, "Invoice", "الفاتورة")}</span>
                </button>
              ) : null}
              {registry.can("deliver") ? (
                <button type="button" className="dk-btn" aria-label={tx(locale, "Confirm delivery", "تأكيد التسليم")} disabled={!podPending(file)} onClick={() => registry.markOne(file.id)}>
                  <PackageCheck size={14} />
                  <span>{tx(locale, "Confirm delivery", "تأكيد التسليم")}</span>
                </button>
              ) : null}
              <span className="cf-stage">
                {registry.can("demo") && (diagram ? !!flowNode && flowNode.kind !== "start" : customFlow ? stageAt > 0 : index > 0) ? (
                  <button type="button" className="dk-btn" aria-label={tx(locale, "Previous stage", "المرحلة السابقة")} onClick={() => askConfirm({ title: tx(locale, "Move back one stage?", "الرجوع مرحلة واحدة؟"), body: tx(locale, "The case returns to the previous stage.", "تعود القضية إلى المرحلة السابقة."), yes: tx(locale, "Move back", "ارجع"), run: () => (diagram ? registry.stepBack(file.id) : registry.rewindOne(file.id)) })}>
                    <ArrowLeft size={14} />
                    <span>{tx(locale, "Previous stage", "المرحلة السابقة")}</span>
                  </button>
                ) : null}
                {registry.can("advance") || registry.mayAdvance(file) ? (
                  <button
                    type="button"
                    className="dk-btn solid"
                    aria-label={nextLabel}
                    disabled={diagram ? flowNode?.kind === "end" || (flowNode ? sequenceFrom(diagram, flowNode.id).length > 1 : false) : !registry.mayAdvance(file) || (customFlow && stageAt >= steps.length - 1)}
                    onClick={() => askConfirm({ title: tx(locale, "Move to the next stage?", "الانتقال إلى المرحلة التالية؟"), body: tx(locale, "This is saved on the case and the workflow moves on.", "يُحفظ هذا على القضية وينتقل مسار العمل."), yes: tx(locale, "Move on", "انتقل"), run: () => (diagram ? registry.stepFlow(file.id) : registry.advanceOne(file.id)) })}
                  >
                    <span>{nextLabel}</span>
                    <ArrowRight size={14} />
                  </button>
                ) : null}
              </span>
            </div>
          </div>
          {pane ? (
            <button type="button" className="cf-dismiss" onClick={onClose}>
              <X size={14} /> {tx(locale, "Close", "إغلاق")}
            </button>
          ) : null}
        </header>

        <div className="cf-layout">
          <div className="cf-main">
            <Fold icon={Truck} title={tx(locale, "Document delivery", "تسليم المستندات")}>
              <div className="cf-pods">
                {deliveries.map((card) => {
                  const noticeCode = card.doc.kind === "notice" ? card.doc.code : null;
                  const live = card.pod !== "na" || (noticeCode !== null && noticeLines.some((line) => line.code === noticeCode)) || (card.doc.kind === "interim" && interimLines.length > 0) || (card.doc.kind === "award" && awardLines.length > 0);
                  const pod = live && card.pod === "na" ? "pending" : card.pod;
                  const preview = noticeCode !== null
                    ? papers.notices.find((item) => item.code === noticeCode)?.state === "on"
                    : readyDoc?.kind === card.doc.kind;
                  const detail = live && card.pod === "na" ? tx(locale, preview ? "Ready to view" : "Issued", preview ? "جاهز للعرض" : "صدر") : card.detail;
                  return (
                  <article key={card.title} className={`cf-pod ${podClass(pod)}`}>
                    <span className="cf-pod-icon">
                      <card.icon size={15} />
                    </span>
                    <div>
                      <b>{card.title}</b>
                      <p>
                        <Status pod={pod} locale={locale} />
                        {detail ? <span>{detail}</span> : null}
                      </p>
                    </div>
                    {live ? <DocButton request={{ caseId: file.id, ...card.doc }} /> : null}
                  </article>
                  );
                })}
              </div>
            </Fold>

            <Fold icon={Users} title={tx(locale, "Parties and proceedings", "الأطراف والإجراءات")} initial={false}>
              <div className="cf-tabs" role="tablist">
                <button type="button" role="tab" aria-selected={detail === "parties"} data-on={detail === "parties"} onClick={() => setDetail((value) => (value === "parties" ? null : "parties"))}>
                  <Users size={13} /> {tx(locale, "Parties and facility", "الأطراف والتسهيل")}
                </button>
                <button type="button" role="tab" aria-selected={detail === "proceedings"} data-on={detail === "proceedings"} onClick={() => setDetail((value) => (value === "proceedings" ? null : "proceedings"))}>
                  <Gavel size={13} /> {tx(locale, "Proceedings", "الإجراءات")}
                </button>
              </div>
              <div className="cf-team">
                <StaffPick
                  label={tx(locale, "Case manager", "مدير القضية")}
                  value={file.caseManager}
                  people={registry.users.filter((user) => user.active && user.role === "case_manager")}
                  editable={registry.can("advance")}
                  empty={tx(locale, "Unassigned", "غير معيّن")}
                  onChange={(caseManager) => registry.assignStaff(file.id, { caseManager })}
                />
                <StaffPick
                  label={tx(locale, "Arbitrator", "المحكم")}
                  value={file.arbitrator}
                  people={registry.users.filter((user) => user.active && user.role === "arbitrator")}
                  editable={registry.can("advance")}
                  empty={tx(locale, "Unassigned", "غير معيّن")}
                  onChange={(arbitrator) => registry.assignStaff(file.id, { arbitrator })}
                />
              </div>
              {detail === "parties" ? (
                <Facts
                  rows={[
                    [tx(locale, "Claimant", "المدعي"), file.claimant],
                    [tx(locale, "Respondent", "المدعى عليه"), file.customer],
                    [tx(locale, "Email", "البريد"), file.email],
                    [tx(locale, "Phone", "الهاتف"), file.phone],
                    [tx(locale, "Address", "العنوان"), file.address],
                    [geoLabel(registry.prefs.dataset, locale), file.emirate],
                    [tx(locale, "Facility no.", "رقم التسهيل"), file.loanNumber],
                    [tx(locale, "Tenure", "المدة"), file.tenure],
                    [tx(locale, "Agreement", "الاتفاق"), file.agreement],
                    [tx(locale, "Product", "المنتج"), file.product],
                    [tx(locale, "Location", "الموقع"), file.location],
                    [tx(locale, "Branch", "الفرع"), file.branch],
                  ]}
                />
              ) : null}
              {detail === "proceedings" ? (
                <Facts
                  rows={[
                    [tx(locale, "Pathway", "المسار"), file.pathway],
                    [tx(locale, "Seat", "المقر"), file.seat],
                    [tx(locale, "Governing law", "القانون واجب التطبيق"), file.governing],
                    [tx(locale, "Language", "اللغة"), file.language],
                    [tx(locale, "Current stage", "المرحلة الحالية"), names[file.milestone]],
                    [tx(locale, "File status", "حالة الملف"), file.locked ? tx(locale, "Locked at award", "مقفلة عند الحكم") : tx(locale, "Open", "مفتوحة")],
                    [tx(locale, "Batch", "الدفعة"), file.batch],
                    [tx(locale, "Region", "المنطقة"), file.region],
                    [tx(locale, "Lender", "الممول"), file.lender],
                    [tx(locale, "Law firm", "مكتب المحاماة"), file.lawFirm],
                    [tx(locale, "Next sitting", "الجلسة التالية"), file.deliveryDate],
                    [tx(locale, "Updated", "آخر تحديث"), file.updated],
                  ]}
                />
              ) : null}
            </Fold>

            <section className="cf-block">
              <div className="cf-tabs">
                {tabs.map(([key, label, Icon, count]) => {
                  const shown = key === "notices" ? noticeLines.length : key === "hearings" ? hearingLines.length : key === "interim" ? interimLines.length : key === "awards" ? awardLines.length : count;
                  return (
                  <button key={key} type="button" data-on={tab === key} onClick={() => setTab(key)}>
                    <Icon size={13} /> {label}
                    <em>{shown}</em>
                  </button>
                  );
                })}
              </div>
              <div className="dk-table-wrap">
                {tab === "notices" ? (
                  <table className="dk-table">
                    <thead>
                      <tr>
                        <th>{tx(locale, "Doc no.", "رقم المستند")}</th>
                        <th>{tx(locale, "Notice", "الإخطار")}</th>
                        <th>{tx(locale, "Sent on", "تاريخ الإرسال")}</th>
                        <th>{tx(locale, "Delivery", "التسليم")}</th>
                        <th>{tx(locale, "Slip", "البوليصة")}</th>
                        <th>{tx(locale, "Sent by", "أرسل بواسطة")}</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {noticeLines.length ? (
                        noticeLines.map((line) => (
                          <tr key={line.code}>
                            <td className="dk-docno">{documentNo(registry.cases, file.id, "notice", line.code)}</td>
                            <td>
                              <StagePill code={line.code} locale={locale} />
                            </td>
                            <td>{line.sent || (papers.notices.find((item) => item.code === line.code)?.state === "done" ? tx(locale, "Issued", "صدر") : tx(locale, "Ready to send", "جاهز للإرسال"))}</td>
                            <td>
                              <Status pod={line.pod} locale={locale} />
                            </td>
                            <td>{line.slip || "—"}</td>
                            <td>{line.sentBy || "—"}</td>
                            <td>
                              <DocButton request={{ caseId: file.id, kind: "notice", code: line.code, title: milestoneName.en[line.code] }} />
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={7}>{tx(locale, "No notice has been issued yet.", "لم يصدر أي إخطار بعد.")}</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                ) : null}
                {tab === "hearings" ? (
                  <table className="dk-table">
                    <thead>
                      <tr>
                        <th>{tx(locale, "Doc no.", "رقم المستند")}</th>
                        <th>{tx(locale, "Sitting", "الجلسة")}</th>
                        <th>{tx(locale, "When", "الموعد")}</th>
                        <th>{tx(locale, "Mode", "النمط")}</th>
                        <th>{tx(locale, "Outcome", "النتيجة")}</th>
                        <th>{tx(locale, "Delivery", "التسليم")}</th>
                        <th>{tx(locale, "Slip", "البوليصة")}</th>
                        <th>{tx(locale, "Arbitrator", "المحكم")}</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {hearingLines.length ? (
                        hearingLines.map((line) => {
                          const order = passedOrder(file, line);
                          return (
                            <tr key={line.code}>
                              <td className="dk-docno">{documentNo(registry.cases, file.id, "hearing", line.code)}</td>
                              <td>
                                <StagePill code={line.code} locale={locale} />
                              </td>
                              <td>{line.when}</td>
                              <td>{line.mode}</td>
                              <td>
                                <Outcome value={line.outcome} />
                              </td>
                              <td>
                                <Status pod={line.pod} locale={locale} />
                              </td>
                              <td>{line.slip || "—"}</td>
                              <td>{file.arbitrator || blank}</td>
                              <td>
                                <span className="cf-row-actions">
                                  <button type="button" className="dk-btn" onClick={() => registry.openBooking(file.id, line.code)}>
                                    <CalendarPlus size={13} /> {tx(locale, "Schedule", "جدولة")}
                                  </button>
                                  <JoinMenu locale={locale} caseId={file.id} code={line.code} />
                                  {order ? <DocButton request={order} /> : null}
                                  <DocButton request={{ caseId: file.id, kind: "hearing", code: line.code, title: milestoneName.en[line.code] }} />
                                </span>
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={9}>{tx(locale, "No hearing has been scheduled yet.", "لم تُجدول أي جلسة بعد.")}</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                ) : null}
                {tab === "interim" ? (
                  <table className="dk-table">
                    <thead>
                      <tr>
                        <th>{tx(locale, "Order", "الأمر")}</th>
                        <th>{tx(locale, "Date", "التاريخ")}</th>
                        <th>{tx(locale, "Delivery", "التسليم")}</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {interimLines.length ? (
                        interimLines.map((line) => (
                          <tr key={line.title}>
                            <td>{line.title}</td>
                            <td>{line.date || (line.pod === "na" ? tx(locale, "Ready to send", "جاهز للإرسال") : "—")}</td>
                            <td>
                              <Status pod={line.pod} locale={locale} />
                            </td>
                            <td>
                              <DocButton request={{ caseId: file.id, kind: "interim", title: line.title }} />
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={4}>{tx(locale, "No interim order has been passed yet.", "لم يصدر أي أمر مؤقت بعد.")}</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                ) : null}
                {tab === "awards" ? (
                  <table className="dk-table">
                    <thead>
                      <tr>
                        <th>{tx(locale, "Doc no.", "رقم المستند")}</th>
                        <th>{tx(locale, "Document", "المستند")}</th>
                        <th>{tx(locale, "Date", "التاريخ")}</th>
                        <th>{tx(locale, "Delivery", "التسليم")}</th>
                        <th>{tx(locale, "Slip", "البوليصة")}</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {awardLines.length ? (
                        awardLines.map((line) => (
                          <tr key={line.title}>
                            <td className="dk-docno">{documentNo(registry.cases, file.id, "award", "award")}</td>
                            <td>{line.title}</td>
                            <td>{line.date || (line.pod === "na" ? tx(locale, "Ready to send", "جاهز للإرسال") : "—")}</td>
                            <td>
                              <Status pod={line.pod} locale={locale} />
                            </td>
                            <td>{line.slip || "—"}</td>
                            <td>
                              <DocButton request={{ caseId: file.id, kind: "award", code: "award", title: line.title }} />
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={6}>{tx(locale, "No award has been passed yet.", "لم يصدر أي حكم بعد.")}</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                ) : null}
                {tab === "files" ? <CaseFiles file={file} locale={locale} /> : null}
                {tab === "charges" ? (
                  <table className="dk-table">
                    <thead>
                      <tr>
                        <th>{tx(locale, "Charge", "الرسم")}</th>
                        <th>{tx(locale, "Stage", "المرحلة")}</th>
                        <th>{tx(locale, "Amount", "المبلغ")}</th>
                        <th>{tx(locale, "Status", "الحالة")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {file.charges.length ? (
                        file.charges.map((charge) => (
                          <tr key={`${charge.milestone}-${charge.label}`}>
                            <td>{charge.label}</td>
                            <td>
                              <StagePill code={charge.milestone} locale={locale} />
                            </td>
                            <td>{formatMoney(charge.amount)}</td>
                            <td>
                              <span className="dk-status" style={{ color: chargeColor[charge.status], background: `${chargeColor[charge.status]}14` }}>
                                {charge.status === "paid" ? (
                                  <CircleCheck size={12} />
                                ) : charge.status === "invoiced" ? (
                                  <Receipt size={12} />
                                ) : (
                                  <CircleDashed size={12} />
                                )}
                                {charge.status}
                              </span>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={4}>
                            {tx(
                              locale,
                              "No charges yet. They appear when a billed stage is left, or when delivery is confirmed.",
                              "لا رسوم بعد. تظهر عند مغادرة مرحلة مفوترة أو عند تأكيد التسليم.",
                            )}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                ) : null}
              </div>
            </section>
          </div>

          <CaseChatter file={file} locale={locale} />
        </div>
        {flowOpen ? <CaseWorkflow file={file} onClose={() => setFlowOpen(false)} /> : null}
        {dialog}
      </div>
  );
  if (pane) return <aside className="vt-preview cf-pane">{page}</aside>;
  return <Shell locale={locale}>{page}</Shell>;
}
