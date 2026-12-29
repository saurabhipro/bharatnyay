"use client";

import { daysHere, useLiveFlow } from "@/lib/live-flow";
import { LIVE, at } from "@/lib/site";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Crosshair, FastForward, Maximize2, Minimize2, Minus, Plus, Upload, Workflow, X } from "lucide-react";
import { Modal } from "@/components/admin/kit";
import { RoleMark } from "@/components/admin/role-mark";
import { StepAct, stepButton, stepKind } from "@/components/admin/step-act";
import { useRegistry } from "@/components/admin/store";
import { useT } from "@/components/admin/i18n";
import type { CaseFile } from "@/data/registry";
import { choiceWord, flowStages, laneTitle, parseBpmn, plainName, preferredEdge, roleLabel, roleReport, sequenceFrom, stageFocus, type LaneRole } from "@/lib/bpmn";

const BPMN_CSS = [at("/vendor/bpmn/diagram-js.css"), at("/vendor/bpmn/bpmn-js.css"), at("/vendor/bpmn/bpmn-embedded.css")];

type BpmnCanvas = {
  zoom: (scale?: number | "fit-viewport", center?: string) => number;
  addMarker: (id: string, marker: string) => void;
  removeMarker: (id: string, marker: string) => void;
  resized: () => void;
  scroll: (delta: { dx?: number; dy?: number }) => void;
  viewbox: (box?: { x: number; y: number; width: number; height: number }) => { outer: { width: number; height: number } };
};

type BpmnElement = { x: number; y: number; width: number; height: number };

type BpmnViewerApi = {
  importXML: (xml: string) => Promise<unknown>;
  destroy: () => void;
  get: ((name: "canvas") => BpmnCanvas) & ((name: "elementRegistry") => { get: (id: string) => BpmnElement | undefined });
};

function loadBpmnStyles() {
  return Promise.all(
    BPMN_CSS.map(
      (href) =>
        new Promise<void>((resolve) => {
          const existing = document.querySelector(`link[data-bpmn="${href}"]`);
          if (existing) {
            resolve();
            return;
          }
          const link = document.createElement("link");
          link.rel = "stylesheet";
          link.href = href;
          link.dataset.bpmn = href;
          link.onload = () => resolve();
          link.onerror = () => resolve();
          document.head.appendChild(link);
        }),
    ),
  );
}

function fitLabels(host: HTMLElement) {
  const measure = document.createElement("canvas").getContext("2d");
  if (!measure) return;
  host.querySelectorAll(".djs-element.djs-shape").forEach((shape) => {
    const visual = shape.querySelector(".djs-visual");
    const label = visual?.querySelector("text.djs-label");
    const box = visual?.querySelector("rect");
    if (!visual || !label || !box) return;
    const width = Number(box.getAttribute("width")) || 0;
    const height = Number(box.getAttribute("height")) || 0;
    if (width < 70 || width > 200 || height < 40 || height > 110) return;
    const spans = [...label.querySelectorAll("tspan")];
    const raw = (spans.length ? spans.map((span) => span.textContent ?? "").join(" ") : label.textContent ?? "").replace(/\s+/g, " ").trim();
    if (!raw) return;
    const text = /cina/i.test(raw) ? plainName(raw) : raw;
    const overflows = spans.some((span) => {
      try {
        return (span as SVGTextContentElement).getComputedTextLength() > width - 16;
      } catch {
        return false;
      }
    });
    const centerX = width / 2;
    label.setAttribute("text-anchor", "middle");
    if (label.getAttribute("data-fit") === text && !overflows) {
      spans.forEach((span) => span.setAttribute("x", String(centerX)));
      return;
    }
    if (!overflows && !/cina/i.test(raw) && spans.length) {
      spans.forEach((span) => span.setAttribute("x", String(centerX)));
      label.setAttribute("data-fit", text);
      return;
    }
    const style = getComputedStyle(label);
    const fontSize = 11;
    measure.font = `400 ${fontSize}px ${style.fontFamily || "Arial, sans-serif"}`;
    const maxW = Math.max(36, width - 16);
    const lines: string[] = [];
    let line = "";
    const take = (word: string) => {
      const next = line ? `${line} ${word}` : word;
      if (measure.measureText(next).width <= maxW) {
        line = next;
        return;
      }
      if (line) lines.push(line);
      if (measure.measureText(word).width <= maxW) {
        line = word;
        return;
      }
      let chunk = "";
      for (const ch of word) {
        const trial = chunk + ch;
        if (measure.measureText(trial).width <= maxW) chunk = trial;
        else {
          if (chunk) lines.push(chunk);
          chunk = ch;
        }
      }
      line = chunk;
    };
    text.split(" ").forEach(take);
    if (line) lines.push(line);
    const lineHeight = 13;
    const maxLines = Math.max(2, Math.floor((height - 10) / lineHeight));
    const shown = lines.slice(0, maxLines);
    if (lines.length > shown.length && shown.length) {
      let last = shown[shown.length - 1];
      while (last.length > 1 && measure.measureText(`${last}…`).width > maxW) last = last.slice(0, -1);
      shown[shown.length - 1] = `${last.replace(/[\s,;:]+$/, "")}…`;
    }
    const block = shown.length * lineHeight;
    const startY = (height - block) / 2 + fontSize;
    label.setAttribute("data-fit", text);
    label.setAttribute("font-size", String(fontSize));
    label.textContent = "";
    shown.forEach((part, index) => {
      const tspan = document.createElementNS("http://www.w3.org/2000/svg", "tspan");
      tspan.setAttribute("x", String(centerX));
      tspan.setAttribute("y", String(Math.round(startY + index * lineHeight)));
      tspan.textContent = part;
      label.appendChild(tspan);
    });
  });
}

function reveal(canvas: BpmnCanvas, host: HTMLElement, id?: string) {
  const node = id ? host.querySelector(`[data-element-id="${CSS.escape(id)}"]`) : null;
  if (!node) return;
  const stage = host.getBoundingClientRect();
  const box = node.getBoundingClientRect();
  if (!box.width && !box.height) return;
  const dx = stage.left + stage.width / 2 - (box.left + box.width / 2);
  const dy = stage.top + stage.height / 2 - (box.top + box.height / 2);
  if (Math.abs(dx) < 16 && Math.abs(dy) < 16) return;
  canvas.scroll({ dx, dy });
}

function frame(canvas: BpmnCanvas, element: BpmnElement | undefined, scale: number) {
  if (!element || !element.width) return;
  const box = canvas.viewbox();
  const width = box.outer.width;
  const height = box.outer.height;
  if (!width || !height) return;
  canvas.viewbox({
    x: element.x + element.width / 2 - width / scale / 2,
    y: element.y + element.height / 2 - height / scale / 2,
    width: width / scale,
    height: height / scale,
  });
}

export function BpmnViewer({ xml, currentId, visited, focusId }: { xml: string; currentId?: string; visited?: string[]; focusId?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<BpmnViewerApi | null>(null);
  const marks = useRef<string[]>([]);
  const [failed, setFailed] = useState("");
  const seen = (visited ?? []).join("\n");

  useEffect(() => {
    const node = host.current;
    if (!node) return;
    let dead = false;
    let viewer: BpmnViewerApi | null = null;
    (async () => {
      await loadBpmnStyles();
      const mod = (await import("bpmn-js/lib/NavigatedViewer")) as { default: new (options: { container: HTMLElement }) => BpmnViewerApi };
      if (dead || !host.current) return;
      viewer = new mod.default({ container: host.current });
      viewerRef.current = viewer;
      try {
        await viewer.importXML(xml);
      } catch {
        if (!dead) setFailed("This XML could not be drawn.");
        return;
      }
      if (dead) return;
      const canvas = viewer.get("canvas");
      const registry = viewer.get("elementRegistry");
      const focus = () => {
        if (dead) return;
        canvas.resized();
        paint(canvas, seen.split("\n").filter(Boolean), currentId, focusId, marks);
        const id = focusId || currentId || "Start_Case";
        frame(canvas, registry.get(id) || registry.get("Start_Case"), 1);
        if (host.current) {
          fitLabels(host.current);
          reveal(canvas, host.current, id);
        }
      };
      focus();
      requestAnimationFrame(focus);
    })();
    return () => {
      dead = true;
      viewer?.destroy();
      viewerRef.current = null;
      marks.current = [];
    };
    // The viewer is rebuilt only when the XML changes. Markers follow in the next effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [xml]);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    paint(viewer.get("canvas"), seen.split("\n").filter(Boolean), currentId, focusId, marks);
    if (host.current) fitLabels(host.current);
  }, [currentId, focusId, seen]);

  useEffect(() => {
    const viewer = viewerRef.current;
    const id = focusId || currentId;
    if (!viewer || !id) return;
    const canvas = viewer.get("canvas");
    frame(canvas, viewer.get("elementRegistry").get(id), 1);
    if (host.current) {
      const node = host.current.querySelector(`[data-element-id="${CSS.escape(id)}"]`);
      node?.parentElement?.appendChild(node);
      reveal(canvas, host.current, id);
    }
  }, [currentId, focusId]);

  useEffect(() => {
    const node = host.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => viewerRef.current?.get("canvas").resized());
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  function zoomBy(factor: number) {
    const viewer = viewerRef.current;
    if (!viewer) return;
    const canvas = viewer.get("canvas");
    canvas.zoom(Math.min(2.5, Math.max(0.2, canvas.zoom() * factor)));
  }

  function center() {
    const viewer = viewerRef.current;
    if (!viewer) return;
    const registry = viewer.get("elementRegistry");
    const id = currentId || "Start_Case";
    frame(viewer.get("canvas"), registry.get(id) || registry.get("Start_Case"), 1);
    if (host.current) reveal(viewer.get("canvas"), host.current, id);
  }

  if (failed) return <p className="bw-empty">{failed}</p>;
  return (
    <div className="bw-stage">
      <div className="bw-zoom">
        <button type="button" className="dk-btn" aria-label="Zoom out" onClick={() => zoomBy(1 / 1.2)}>
          <Minus size={14} />
        </button>
        <button type="button" className="dk-btn" aria-label="Zoom in" onClick={() => zoomBy(1.2)}>
          <Plus size={14} />
        </button>
        <button type="button" className="dk-btn" aria-label="Show the whole diagram" title="Show the whole diagram" onClick={() => viewerRef.current?.get("canvas").zoom("fit-viewport", "auto")}>
          <Maximize2 size={14} />
        </button>
        <button type="button" className="dk-btn" aria-label="Show current step" title="Show current step" onClick={center}>
          <Crosshair size={14} />
        </button>
      </div>
      <div className="bw-canvas" ref={host} />
      <p className="bw-hint">Scroll to zoom. Drag to move.</p>
    </div>
  );
}

function paint(canvas: BpmnCanvas, visited: string[] | undefined, currentId: string | undefined, focusId: string | undefined, marks: { current: string[] }) {
  for (const id of marks.current) {
    canvas.removeMarker(id, "bw-current");
    canvas.removeMarker(id, "bw-done");
    canvas.removeMarker(id, "bw-pick");
  }
  const next: string[] = [];
  for (const id of visited ?? []) {
    if (id === currentId) continue;
    try {
      canvas.addMarker(id, "bw-done");
      next.push(id);
    } catch {
      /* element is not on the canvas */
    }
  }
  if (currentId) {
    try {
      canvas.addMarker(currentId, "bw-current");
      next.push(currentId);
    } catch {
      /* element is not on the canvas */
    }
  }
  if (focusId) {
    try {
      canvas.addMarker(focusId, "bw-pick");
      next.push(focusId);
    } catch {
      /* element is not on the canvas */
    }
  }
  marks.current = next;
}

export function WorkflowDiagram() {
  const registry = useRegistry();
  const t = useT();
  const [error, setError] = useState("");
  const live = useLiveFlow();
  const file = registry.bpmn ?? live;
  const diagram = useMemo(() => {
    if (!file?.xml) return null;
    try {
      return parseBpmn(file.xml, file.fileName);
    } catch {
      return null;
    }
  }, [file]);
  const roles = diagram ? roleReport(diagram) : [];
  const locked = LIVE || registry.viewer?.role === "tenant_admin"; // on real data the diagram comes with the app

  async function loadSample() {
    setError("");
    const response = await fetch(at("/vendor/bpmn/Arbitration-Workflow.bpmn"));
    if (!response.ok) {
      setError(t("The sample diagram is missing.", "الرسم النموذجي غير موجود."));
      return;
    }
    registry.importBpmn(await response.text(), "Arbitration-Workflow.bpmn");
  }

  async function onFile(list: FileList | null) {
    const picked = list?.[0];
    if (!picked) return;
    setError("");
    registry.importBpmn(await picked.text(), picked.name);
  }

  return (
    <section className="dk-panel bw-panel">
      <div className="dk-panel-head">
        <span>
          {t("BPMN diagram", "مخطط BPMN")}
          <small>{t(LIVE ? "The steps of every case, and who does each one." : "One diagram runs every bank. Import replaces it. Roles are matched to the sign-in roles already in the registry.", LIVE ? "خطوات كل قضية ومن يقوم بكل خطوة." : "مخطط واحد لكل البنوك. الاستيراد يستبدله. تُطابق الأدوار أدوار الدخول الموجودة.")}</small>
        </span>
        {locked ? null : (
        <span className="pm-tools">
          <button type="button" className="dk-btn" onClick={() => void loadSample()}>
            <Workflow size={14} /> {t("Use arbitration diagram", "استخدم مخطط التحكيم")}
          </button>
          <label className="dk-btn">
            <Upload size={14} /> {t("Import BPMN", "استيراد BPMN")}
            <input type="file" accept=".bpmn,.xml,text/xml" hidden onChange={(event) => void onFile(event.target.files)} />
          </label>
          {file ? (
            <button type="button" className="dk-btn" onClick={() => registry.clearBpmn()}>
              <X size={14} /> {t("Remove", "إزالة")}
            </button>
          ) : null}
        </span>
        )}
      </div>
      {error ? <p className="bw-error">{error}</p> : null}
      {!file || !diagram ? (
        <p className="bw-empty">{t("No diagram yet. Import a .bpmn file, or load the arbitration diagram.", "لا مخطط بعد. استورد ملف .bpmn أو حمّل مخطط التحكيم.")}</p>
      ) : (
        <>
          <p className="bw-meta">
            <b>{plainName(diagram.processName)}</b>
            <span>{file.fileName}</span>
            <span>{diagram.nodes.length} {t("steps", "خطوات")}</span>
          </p>
          <ul className="bw-roles">
            {roles.map((role) => (
              <li key={role.name} data-status={role.status}>
                <b>{LIVE ? laneTitle(role.name, role.role) : role.role ? roleLabel(role.role) : role.name}</b>
                <span>
                  {role.status === "exists"
                    ? LIVE ? t("A person does these steps.", "يقوم شخص بهذه الخطوات.") : t(`Sign-in role already exists: ${roleLabel(role.role)}`, `دور الدخول موجود: ${roleLabel(role.role)}`)
                    : role.status === "system"
                      ? t("Automated lane. No sign-in is created.", "مسار آلي. لا يُنشأ دخول.")
                      : t("No matching sign-in role. Kept on the diagram only.", "لا دور دخول مطابق. يبقى على المخطط فقط.")}
                </span>
              </li>
            ))}
          </ul>
          <BpmnViewer xml={file.xml} />
        </>
      )}
    </section>
  );
}

function roleText(role: LaneRole | null, t: (en: string, ar: string) => string) {
  if (role === "platform") return t("ODR Platform", "منصة التسوية");
  if (role === "case_manager") return t("Case Manager", "مدير القضية");
  if (role === "arbitrator") return t("Arbitrator", "المحكم");
  if (role === "lender") return t("Lender", "الممول");
  if (role === "customer") return t("Customer", "العميل");
  if (role === "finance") return t("Finance", "المالية");
  if (role === "admin") return t("Administrator", "مسؤول النظام");
  return t("Workflow", "مسار العمل");
}

export function pendingPerson(file: CaseFile, role: LaneRole | null, users: { name: string; role: string; active: boolean; lender: string }[]) {
  if (role === "case_manager") return file.caseManager;
  if (role === "arbitrator") return file.arbitrator;
  if (role === "customer") return file.customer;
  if (role === "platform") return "System";
  if (role === "lender") return users.find((item) => item.active && item.role === "lender" && item.lender && item.lender === file.lender)?.name || file.lender;
  if (role === "finance" || role === "admin") return users.find((item) => item.active && item.role === role)?.name ?? "";
  return "";
}

function daysOnStep(file: CaseFile, nodeName: string) {
  const arrived = file.activity.find((line) => line.at && line.text.startsWith(`Workflow · ${nodeName}`));
  if (!arrived?.at) return 0;
  const days = Math.floor((Date.now() - new Date(arrived.at).getTime()) / 86_400_000);
  return Number.isFinite(days) ? Math.max(0, days) : 0;
}

export function CaseWorkflow({ file, onClose }: { file: CaseFile; onClose: () => void }) {
  const registry = useRegistry();
  const live = useLiveFlow();
  // on real data the place on the diagram follows the registry stage of the case
  const followed = !registry.bpmn && Boolean(live);
  const t = useT();
  const [full, setFull] = useState(false);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [act, setAct] = useState(false);
  const stored = registry.bpmn ?? live;
  const diagram = useMemo(() => {
    if (!stored?.xml) return null;
    try {
      return parseBpmn(stored.xml, stored.fileName);
    } catch {
      return null;
    }
  }, [stored]);
  const tokenId = diagram?.nodes.find((node) => node.id === file.flowNodeId)?.id ?? diagram?.nodes.find((node) => node.kind === "start")?.id;
  const shownId = focusId ?? tokenId;

  useEffect(() => {
    if (!shownId) return;
    document.querySelector(`.bw-list [data-node="${CSS.escape(shownId)}"]`)?.scrollIntoView({ block: "nearest" });
  }, [shownId]);

  if (!diagram) {
    return (
      <Modal title={t("Workflow", "مسار العمل")} subtitle={LIVE ? "" : t("Import a BPMN diagram under Masters → Workflow.", "استورد مخطط BPMN من الأدلة ← مسار العمل.")} onClose={onClose} bar>
        <p className="bw-empty">{LIVE ? t("Loading the diagram…", "جارٍ تحميل المخطط…") : t("No diagram has been imported yet.", "لم يُستورد أي مخطط بعد.")}</p>
      </Modal>
    );
  }
  const start = diagram.nodes.find((node) => node.kind === "start");
  const current = diagram.nodes.find((node) => node.id === file.flowNodeId) ?? start ?? null;
  const outs = current ? sequenceFrom(diagram, current.id) : [];
  const forward = current ? preferredEdge(diagram, current.id) : null;
  const atEnd = current?.kind === "end";
  const listed = flowStages(diagram);
  const focus = stageFocus(diagram, listed, current?.id);
  const stepAt = listed.findIndex((node) => node.id === (current?.kind === "gateway" ? focus : current?.id));
  const covered = new Set(file.flowVisited ?? []).size;
  const who = current ? roleText(current.role, t) : t("Workflow", "مسار العمل");
  const personRaw = current ? pendingPerson(file, current.role, registry.users) : "";
  const person = personRaw === "System" ? t("System", "النظام") : personRaw || t("Unassigned", "غير معيّن");
  const days = followed ? daysHere(file) : current ? daysOnStep(file, current.name) : 0;
  const age = current?.waitDays
    ? t(`${Math.min(days, current.waitDays)} / ${current.waitDays} days`, `${Math.min(days, current.waitDays)} / ${current.waitDays} يوماً`)
    : days <= 0
      ? t("Today", "اليوم")
      : days === 1
        ? t("1 day", "يوم واحد")
        : t(`${days} days`, `${days} يوماً`);
  const waiting = !atEnd && !!current?.waitDays && days >= current.waitDays;

  return (
    <Modal
      title={t("Workflow", "مسار العمل")}
      subtitle={plainName(diagram.processName)}
      onClose={onClose}
      onEscape={() => (act ? setAct(false) : full ? setFull(false) : onClose())}
      bar
      size="xl"
      className={full ? "mk-full" : undefined}
      actions={
        <button
          type="button"
          className="mk-x"
          aria-pressed={full}
          aria-label={full ? t("Exit full screen", "إنهاء ملء الشاشة") : t("Full screen", "ملء الشاشة")}
          onClick={() => setFull((open) => !open)}
        >
          {full ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
        </button>
      }
      footer={
        <>
          <span className="bw-progress">{covered} / {diagram.nodes.length}</span>
          <span style={{ flex: 1 }} />
          {followed ? (
            file.milestone !== "award" && registry.mayAdvance(file) && registry.can("advance") ? (
              <button type="button" className="dk-btn solid" onClick={() => registry.advanceOne(file.id)}>{t("Next stage", "المرحلة التالية")}</button>
            ) : null
          ) : (
          <>
          <button type="button" className="dk-btn" onClick={() => registry.coverFlow(file.id)} disabled={!registry.can("demo")}>
            <FastForward size={14} /> {t("Cover all steps", "تغطية كل الخطوات")}
          </button>
          <button type="button" className="dk-btn solid" onClick={() => setAct(true)} disabled={atEnd || !current || !registry.can("demo")}>
            {current ? stepButton(stepKind(current, outs.length), t) : t("Next", "التالي")}
          </button>
          </>
          )}
        </>
      }
    >
      <div className="bw-status">
        <div className="bw-stat">
          <span>{t("Step", "الخطوة")}</span>
          <strong>
            {stepAt >= 0 ? stepAt + 1 : t("Decision", "قرار")}
            {stepAt >= 0 ? <small>/{listed.length}</small> : null}
          </strong>
        </div>
        <div className="bw-stat bw-stat-who">
          <span>{atEnd ? t("Status", "الحالة") : t("Pending with", "معلّق لدى")}</span>
          {atEnd ? (
            <strong>{t("Finished", "مكتمل")}</strong>
          ) : (
            <span className="bw-who">
              <RoleMark name={who} />
              <b>{person}</b>
            </span>
          )}
          <em>{current ? plainName(current.name) : t("Start of the diagram", "بداية المخطط")}</em>
        </div>
        <div className="bw-stat" data-hot={waiting ? "true" : "false"}>
          <span>{atEnd ? t("Closed", "أُغلق") : t("On this step", "في هذه الخطوة")}</span>
          <strong>{atEnd ? t("Done", "تم") : age}</strong>
        </div>
      </div>
      <div className="bw-case">
        <aside>
          <p className="bw-now">{t("Steps", "الخطوات")}</p>
          {current?.kind === "timer" && !followed ? <p className="bw-wait">{t("The wait is not applied in this demo. Force next moves straight on.", "لا يُطبَّق الانتظار في هذا العرض. التقدم فوراً يتجاوزه.")}</p> : null}
          {followed ? <p className="bw-wait">{t("The place on the diagram follows the stage of the case. The steps in between are not recorded one by one.", "الموضع على المخطط يتبع مرحلة القضية. الخطوات بينها لا تُسجَّل واحدة واحدة.")}</p> : null}
          {outs.length > 1 && !followed ? (
            <div className="bw-branches">
              <span>{t("Choose a branch", "اختر فرعاً")}</span>
              {[...outs].sort((a, b) => (choiceWord(a.name).word === "yes" ? 0 : choiceWord(a.name).word === "no" ? 1 : 2) - (choiceWord(b.name).word === "yes" ? 0 : choiceWord(b.name).word === "no" ? 1 : 2)).map((edge) => {
                const choice = choiceWord(edge.name);
                const word = choice.word === "yes" ? t("Yes", "نعم") : choice.word === "no" ? t("No", "لا") : edge.name || edge.target;
                return (
                  <button key={edge.id} type="button" className="dk-btn" data-choice={choice.word} data-forward={edge.id === forward?.id} disabled={!registry.can("demo")} onClick={() => setAct(true)}>
                    {choice.word === "yes" ? <Check size={14} /> : choice.word === "no" ? <X size={14} /> : null}
                    {word}{choice.detail ? ` · ${choice.detail}` : ""}
                  </button>
                );
              })}
            </div>
          ) : null}
          <ol className="bw-list">
            {listed.map((node, index) => {
              const on = node.id === current?.id || (current?.kind === "gateway" && node.id === focus);
              const state = on ? "on" : (file.flowVisited ?? []).includes(node.id) ? "done" : "";
              const owner = pendingPerson(file, node.role, registry.users);
              const ownerName = owner === "System" ? t("System", "النظام") : owner || t("Unassigned", "غير معيّن");
              return (
                <li key={node.id} data-node={node.id} data-state={state} data-picked={shownId === node.id}>
                  <button type="button" className="bw-step" onClick={() => setFocusId(node.id)}>
                    <span className="bw-cardhead">
                      <span className="bw-no">{index + 1}</span>
                      <span className="bw-flag">{state === "on" ? t("Now", "الآن") : state === "done" ? (followed ? t("Passed", "تم تجاوزها") : t("Done", "تم")) : followed && index < stepAt ? t("If needed", "عند الحاجة") : t("Ahead", "لاحق")}</span>
                    </span>
                    <b>{plainName(node.name)}</b>
                    <span className="bw-meta">
                      <RoleMark name={roleText(node.role, t)} />
                      <em data-quiet={owner ? "false" : "true"}>{ownerName}</em>
                      {node.waitDays ? <span className="bw-days">{t(`${node.waitDays} days`, `${node.waitDays} يوماً`)}</span> : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </aside>
        <BpmnViewer xml={stored!.xml} currentId={current?.id} visited={file.flowVisited} focusId={focusId ?? undefined} />
      </div>
      {act && current ? <StepAct file={file} node={current} diagram={diagram} onClose={() => setAct(false)} /> : null}
    </Modal>
  );
}
