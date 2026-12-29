import { useEffect, useState } from "react";
import type { CaseFile, MilestoneCode } from "@/data/registry";
import { stepsFromDiagram, type ProcessProfile } from "@/data/processes";
import { BRAND_LATIN } from "@/lib/brand";
import { parseBpmn } from "@/lib/bpmn";
import { at, LIVE } from "@/lib/site";

/*
 * The firm's arbitration workflow on real data: one BPMN file gives both the diagram and the stage table (29 stages, 71 days).
 * The registry itself stores eight stages per case. Each one has a place on the diagram, so where a case stands is worked out
 * from its registry stage and never stored.
 */
export type FlowFile = { fileName: string; xml: string };
export const FLOW_ID = "hdr";
const NAME = "Arbitration-Workflow.bpmn";
let kept: FlowFile | null = null;
let asked: Promise<FlowFile | null> | null = null;

export function loadFlow(): Promise<FlowFile | null> {
  asked ??= fetch(at(`/vendor/bpmn/${NAME}`))
    .then((r) => (r.ok ? r.text() : Promise.reject(new Error("missing"))))
    // the file names the institution in one label; the workspace leaves that name out everywhere
    .then((xml) => (kept = { fileName: NAME, xml: xml.replaceAll(" by CINA", "") }))
    .catch(() => (asked = null));
  return asked;
}

export function useLiveFlow(): FlowFile | null {
  const [file, setFile] = useState<FlowFile | null>(kept);
  useEffect(() => {
    if (!LIVE || kept) return;
    let gone = false;
    void loadFlow().then((next) => (gone ? undefined : setFile(next)));
    return () => {
      gone = true;
    };
  }, []);
  return file;
}

/** The stage table, read from the diagram. */
export function flowSheet(file: FlowFile | null): ProcessProfile | null {
  if (!file) return null;
  try {
    const steps = stepsFromDiagram(parseBpmn(file.xml, file.fileName), FLOW_ID);
    return steps.length ? { id: FLOW_ID, bank: BRAND_LATIN, track: "HDR", builtin: true, summary: "", steps } : null;
  } catch {
    return null;
  }
}

/** The way through the diagram when the borrower neither objects nor appears. */
const PATH = [
  "Start_Case", "T_Upload", "T_Scrutiny", "G_Complete", "T_Notice1", "S_Notice1", "Timer_18D", "G_Served1", "G_Objection", "G_Merge1", "T_Commence", "S_Commence", "T_Appoint", "S_Appoint", "T_Disclose", "T_SOC",
  "S_Hearing1", "Timer_7D", "T_Hearing1", "G_Appeared1", "T_Sec17", "S_Hearing2", "Timer_20D", "T_Hearing2", "G_Appeared2", "T_ExParte", "S_ExParte", "T_Evidence", "T_Reserve", "T_Award", "S_Award", "End_Award",
];
/** Notice 2 goes with commencement and Notice 3 with the appointment, as in lib/bpmn.ts. */
const PLACE: Record<MilestoneCode, string> = {
  commencement: "T_Scrutiny", notice_1: "Timer_18D", notice_2: "S_Commence", notice_3: "S_Appoint", hearing_1: "T_Hearing1", hearing_2: "T_Hearing2", hearing_3: "T_Reserve", award: "T_Award",
};

export function placeOnFlow(file: Pick<CaseFile, "milestone" | "locked" | "awards">) {
  const signed = file.milestone === "award" && file.awards.some((line) => line.pod === "done");
  const node = file.locked ? "End_Award" : signed ? "S_Award" : PLACE[file.milestone];
  return { stageId: `${FLOW_ID}-${node}`, flowNodeId: node, flowVisited: PATH.slice(0, PATH.indexOf(node)) };
}

/** Whole days since the case came to its stage. */
export const daysHere = (file: CaseFile) => Math.max(0, Math.floor((Date.now() - new Date(file.updated).getTime()) / 86_400_000) || 0);
