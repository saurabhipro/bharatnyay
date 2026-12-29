"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Download, Pencil, Plus, Search, Split, Trash2 } from "lucide-react";
import { RoleMark } from "@/components/admin/role-mark";
import { Shell } from "@/components/admin/Shell";
import { useLocale, useT } from "@/components/admin/i18n";
import { WorkflowDiagram } from "@/components/admin/bpmn-view";
import { Modal } from "@/components/admin/kit";
import { useRegistry } from "@/components/admin/store";
import { nextShort, SERVICE_MODES, splitStep, stepShort, stepWindows, type ProcessProfile, type ProcessStep, type ServiceMode } from "@/data/processes";
import { categoryName, PHASE_RULES, stepPhase } from "@/lib/bpmn";
import type { Locale } from "@/lib/paths";
import { LIVE } from "@/lib/site";
import { downloadWorkbook } from "@/lib/xlsx";

function totalDays(steps: ProcessStep[]) {
  return steps.reduce((sum, step) => sum + Math.max(0, step.days), 0);
}

type SortKey = "n" | "stage" | "category" | "role" | "desc" | "days" | "window" | "service";

function categoryOf(name: string, saved: string | undefined, previous: string) {
  if (saved && PHASE_RULES.some((rule) => rule.id === saved)) return saved;
  return stepPhase(name)?.id ?? previous;
}

function modeLabel(id: string, locale: Locale) {
  const mode = SERVICE_MODES.find((item) => item.id === id);
  return mode ? (locale === "ar" ? mode.ar : mode.en) : id;
}

function SortHead({
  label,
  col,
  sort,
  onSort,
}: {
  label: string;
  col: SortKey;
  sort: { key: SortKey; dir: 1 | -1 } | null;
  onSort: (key: SortKey) => void;
}) {
  const on = sort?.key === col;
  const Icon = on ? (sort.dir === 1 ? ArrowUp : ArrowDown) : ArrowUpDown;
  return (
    <th>
      <button type="button" className="pm-sort" data-on={on} onClick={() => onSort(col)}>
        {label}
        <Icon size={12} />
      </button>
    </th>
  );
}

function StageDialog({
  step,
  index,
  steps,
  fresh,
  onSave,
  onClose,
  onRemove,
  onSplit,
}: {
  step: ProcessStep;
  index: number;
  steps: ProcessStep[];
  fresh?: boolean;
  onSave: (step: ProcessStep) => void;
  onClose: () => void;
  onRemove: () => void;
  onSplit: () => void;
}) {
  const locale = useLocale();
  const t = useT();
  const [draft, setDraft] = useState(step);
  const preview = steps.map((item, at) => (at === index ? draft : item));
  const window = stepWindows(preview)[index];
  const span = draft.days > 0 && window ? `${window.from}–${window.to}` : "—";
  const set = (patch: Partial<ProcessStep>) => setDraft((prev) => ({ ...prev, ...patch }));
  const toggle = (mode: ServiceMode) => {
    const modes = draft.modes.includes(mode) ? draft.modes.filter((item) => item !== mode) : [...draft.modes, mode];
    set({ modes });
  };

  return (
    <Modal
      title={fresh ? t("New stage", "مرحلة جديدة") : t("Edit stage", "تعديل المرحلة")}
      subtitle={t("Stage, days, how it is served, and the note.", "المرحلة والأيام وطريقة التبليغ والملاحظة.")}
      onClose={onClose}
      size="lg"
      footer={
        <>
          {fresh ? <span style={{ flex: 1 }} /> : (
            <span className="pm-dialog-tools">
              <button type="button" className="dk-btn" onClick={onSplit}>
                <Split size={14} /> {t("Break", "تقسيم")}
              </button>
              <button type="button" className="dk-btn" onClick={onRemove} disabled={steps.length < 2}>
                <Trash2 size={14} /> {t("Remove", "حذف")}
              </button>
            </span>
          )}
          <span style={{ flex: 1 }} />
          <button type="button" className="dk-btn" onClick={onClose}>
            {t("Cancel", "إلغاء")}
          </button>
          <button type="button" className="dk-btn solid" onClick={() => onSave(draft)}>
            {t("Save", "حفظ")}
          </button>
        </>
      }
    >
      <div className="st-form pm-dialog">
        <label>
          <span>{t("Stage", "المرحلة")}</span>
          <input maxLength={16} value={draft.short} onChange={(event) => set({ short: event.target.value.slice(0, 16) })} autoFocus />
        </label>
        <label>
          <span>{t("Category", "الفئة")}</span>
          <select value={draft.category ?? ""} onChange={(event) => set({ category: event.target.value })}>
            <option value="">{t("Choose", "اختر")}</option>
            {PHASE_RULES.map((rule) => (
              <option key={rule.id} value={rule.id}>
                {locale === "ar" ? rule.ar : rule.en}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>{t("Role", "الدور")}</span>
          <input value={draft.role ?? ""} onChange={(event) => set({ role: event.target.value })} />
        </label>
        <label>
          <span>{t("Days", "الأيام")}</span>
          <input type="number" min={0} value={draft.days} onChange={(event) => set({ days: Math.max(0, Number(event.target.value) || 0) })} />
        </label>
        <label className="st-span">
          <span>{t("Stage description", "وصف المرحلة")}</span>
          <input value={draft.name} onChange={(event) => set({ name: event.target.value })} />
        </label>
        <p className="st-span pm-window">
          {t("Window", "المدة")} {span}
        </p>
        <div className="st-field st-span">
          <span>{t("Service", "التبليغ")}</span>
          <div className="pm-modes">
            {SERVICE_MODES.map((mode) => (
              <button key={mode.id} type="button" data-on={draft.modes.includes(mode.id)} onClick={() => toggle(mode.id)}>
                {locale === "ar" ? mode.ar : mode.en}
              </button>
            ))}
          </div>
        </div>
        <label className="st-span">
          <span>{t("Note", "ملاحظة")}</span>
          <textarea value={draft.note} onChange={(event) => set({ note: event.target.value })} />
        </label>
      </div>
    </Modal>
  );
}

export function WorkflowScreen({ locale }: { locale: Locale }) {
  return (
    <Shell locale={locale}>
      <div className="dk-page">
        <ProcessMaster />
      </div>
    </Shell>
  );
}

export function ProcessMaster() {
  const registry = useRegistry();
  const locale = useLocale();
  const t = useT();
  const processes = registry.processes?.length ? registry.processes : [];
  const runningId = processes.some((item) => item.id === registry.prefs.processId) ? registry.prefs.processId : "odr";
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 } | null>(null);
  const [edit, setEdit] = useState<{ step: ProcessStep; index: number; fresh?: boolean } | null>(null);
  const current = processes.find((item) => item.id === runningId) ?? processes[0];
  const locked = LIVE || registry.viewer?.role === "tenant_admin"; // on real data the stages come from the diagram

  const write = (next: ProcessProfile[]) => registry.saveProcesses(next);

  const patchCurrent = (steps: ProcessStep[]) => {
    if (!current) return;
    write(processes.map((item) => (item.id === current.id ? { ...item, steps } : item)));
  };

  const windows = useMemo(() => (current ? stepWindows(current.steps) : []), [current]);
  const rows = useMemo(() => {
    if (!current) return [];
    const needle = query.trim().toLowerCase();
    let previous = "filing";
    const listed = current.steps.map((step, index) => {
      const window = windows[index];
      const word = stepShort(step, index, current.id);
      const category = categoryOf(step.name, step.category, previous);
      previous = category;
      const service = step.modes.map((id) => modeLabel(id, locale)).join(" ");
      return { step, index, window, word, category, service };
    });
    const matched = needle
      ? listed.filter((row) => `${row.word} ${categoryName(row.category, locale)} ${row.step.role ?? ""} ${row.step.name} ${row.service}`.toLowerCase().includes(needle))
      : listed;
    if (!sort) return matched;
    const value = (row: (typeof matched)[number]) => {
      if (sort.key === "n") return row.index;
      if (sort.key === "stage") return row.word;
      if (sort.key === "category") return categoryName(row.category, locale);
      if (sort.key === "role") return row.step.role ?? "";
      if (sort.key === "desc") return row.step.name;
      if (sort.key === "days") return row.step.days;
      if (sort.key === "window") return row.window?.from ?? 0;
      return row.service;
    };
    return [...matched].sort((a, b) => {
      const left = value(a);
      const right = value(b);
      const order = typeof left === "number" && typeof right === "number" ? left - right : String(left).localeCompare(String(right), "en", { numeric: true });
      return order * sort.dir;
    });
  }, [current, windows, query, sort, locale]);

  function toggleSort(key: SortKey) {
    setSort((prev) => (prev?.key === key ? (prev.dir === 1 ? { key, dir: -1 } : null) : { key, dir: 1 }));
  }

  if (!current) return null;
  const days = totalDays(current.steps);

  return (
    <section className="pm">
      <header className="dk-head">
        <div>
          <h1>{t("Workflow", "مسار العمل")}</h1>
          <p>
            {LIVE
              ? t("Every case follows these stages. They are read from the diagram below.", "تتبع كل قضية هذه المراحل، وهي مأخوذة من المخطط أدناه.")
              : locked
              ? t("This workflow was attached to your tenant by the platform. You can change settings and users, not these stages.", "هذا المسار ربطته المنصة بجهتك. يمكنك تغيير الإعدادات والمستخدمين، لا هذه المراحل.")
              : t("Choose the bank, then read the stages here. Edit opens the stage, including the note.", "اختر البنك، ثم اقرأ المراحل هنا. التعديل يفتح المرحلة مع الملاحظة.")}
          </p>
        </div>
      </header>

      <div className="pm-switch" role="listbox" aria-label={t("Running process", "المسار العامل")}>
        {processes.map((item) => {
          const on = item.id === runningId;
          return (
            <button
              key={item.id}
              type="button"
              className="pm-card"
              data-on={on}
              onClick={() => {
                if (locked || item.id === runningId) return;
                registry.runProcess(item.id);
              }}
            >
              {item.logo ? <img className="pm-logo" src={item.logo} alt="" /> : null}
              <span className="pm-card-copy">
                <span>
                  {item.track} · {item.bank}
                </span>
                <b>
                  {item.steps.length} {t("stages", "مراحل")} · {totalDays(item.steps)} {t("days", "يوماً")}
                </b>
                <small>{on ? t("Running", "يعمل الآن") : t("Switch to this", "التبديل إليه")}</small>
              </span>
            </button>
          );
        })}
      </div>

      <div className="dk-panel">
        <div className="dk-panel-head pm-bar">
          <span>
            {current.track} · {current.bank}
            <small>
              {current.steps.length} {t("stages", "مراحل")} · {days} {t("days", "يوماً")}
            </small>
          </span>
        </div>
        <div className="pm-find">
          <label className="dv-search">
            <Search size={15} className="dv-search-icon" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("Search stage, role, or description", "ابحث بالمرحلة أو الدور أو الوصف")}
            />
          </label>
          <span className="pm-find-end">
            <span>
              {rows.length === current.steps.length
                ? `${current.steps.length} ${t("stages", "مراحل")}`
                : `${rows.length} / ${current.steps.length}`}
            </span>
            <button
              type="button"
              className="dk-btn"
              onClick={() => {
                const head = [
                  "#",
                  t("Stage", "المرحلة"),
                  t("Category", "الفئة"),
                  t("Role", "الدور"),
                  t("Stage description", "وصف المرحلة"),
                  t("Days", "الأيام"),
                  t("Window", "المدة"),
                  t("Service", "التبليغ"),
                  t("Note", "ملاحظة"),
                ];
                const body = rows.map(({ step, index, window, word, category }) => [
                  index + 1,
                  word,
                  categoryName(category, locale),
                  step.role ?? "",
                  step.name,
                  step.days,
                  step.days > 0 && window ? `${window.from}-${window.to}` : "",
                  step.modes.map((id) => modeLabel(id, locale)).join(", "),
                  step.note,
                ]);
                const bank = current.bank.replace(/[^\w\u0600-\u06FF.-]+/g, "-").replace(/^-|-$/g, "") || "workflow";
                downloadWorkbook(`${current.track}-${bank}-workflow.xlsx`, `${current.track} ${current.bank}`, [head, ...body]);
              }}
            >
              <Download size={14} /> {t("Export Excel", "تصدير إكسل")}
            </button>
          </span>
        </div>
        <div className="dk-table-wrap">
          <table className="dk-table pm-table pm-read">
            <thead>
              <tr>
                <SortHead label="#" col="n" sort={sort} onSort={toggleSort} />
                <SortHead label={t("Stage", "المرحلة")} col="stage" sort={sort} onSort={toggleSort} />
                <SortHead label={t("Category", "الفئة")} col="category" sort={sort} onSort={toggleSort} />
                <SortHead label={t("Role", "الدور")} col="role" sort={sort} onSort={toggleSort} />
                <SortHead label={t("Stage description", "وصف المرحلة")} col="desc" sort={sort} onSort={toggleSort} />
                <SortHead label={t("Days", "الأيام")} col="days" sort={sort} onSort={toggleSort} />
                <SortHead label={t("Window", "المدة")} col="window" sort={sort} onSort={toggleSort} />
                <SortHead label={t("Service", "التبليغ")} col="service" sort={sort} onSort={toggleSort} />
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td className="pm-empty" colSpan={9}>
                    {t("No stage matches that search.", "لا مرحلة تطابق البحث.")}
                  </td>
                </tr>
              ) : null}
              {rows.map(({ step, index, window, word, category }) => {
                const span = step.days > 0 && window ? `${window.from}–${window.to}` : "—";
                return (
                  <tr key={step.id}>
                    <td className="st-num">{index + 1}</td>
                    <td className="pm-word">{word}</td>
                    <td>{categoryName(category, locale)}</td>
                    <td className="pm-role">{step.role ? <RoleMark name={step.role} /> : "—"}</td>
                    <td className="pm-desc">{step.name}</td>
                    <td className="pm-window">{step.days}</td>
                    <td className="pm-window">{span}</td>
                    <td>
                      <div className="pm-modes pm-modes-read">
                        {step.modes.map((id) => (
                          <span key={id}>{modeLabel(id, locale)}</span>
                        ))}
                      </div>
                    </td>
                    <td className="pm-row-actions">
                      {locked ? null : (
                        <button type="button" title={t("Edit", "تعديل")} onClick={() => setEdit({ step: { ...step, category }, index })}>
                          <Pencil size={14} />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {locked ? null : (
        <div className="pm-add">
          <button type="button" className="dk-btn" onClick={() => setEdit({ step: { id: `${current.id}-n-${Date.now().toString(36)}`, short: nextShort(), name: "", category: "filing", days: 1, modes: ["email"], note: "" }, index: current.steps.length, fresh: true })}>
            <Plus size={14} /> {t("Add stage", "إضافة مرحلة")}
          </button>
        </div>
        )}
      </div>
      <WorkflowDiagram />
      {edit ? (
        <StageDialog
          step={edit.step}
          index={edit.index}
          steps={edit.fresh ? [...current.steps, edit.step] : current.steps}
          fresh={edit.fresh}
          onClose={() => setEdit(null)}
          onSave={(step) => {
            patchCurrent(edit.fresh ? [...current.steps, step] : current.steps.map((item) => (item.id === step.id ? step : item)));
            setEdit(null);
          }}
          onRemove={() => {
            patchCurrent(current.steps.filter((item) => item.id !== edit.step.id));
            setEdit(null);
          }}
          onSplit={() => {
            const [left, right] = splitStep(edit.step);
            patchCurrent(current.steps.flatMap((item) => (item.id === edit.step.id ? [left, right] : [item])));
            setEdit(null);
          }}
        />
      ) : null}
    </section>
  );
}
