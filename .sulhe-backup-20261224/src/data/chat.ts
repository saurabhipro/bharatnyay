import type { HearingLine } from "@/data/registry";

export type ChatFile = { id: string; name: string; size: number; type: string };

/** `note` messages are internal case notes: they show in the case chatter but are not sent to followers. */
export type ChatMessage = { id: string; from: string; text: string; at: string; files: ChatFile[]; kind?: "note" };

/** A conversation; `members` are the user ids following it, `reads` the last time each member opened it. */
export type ChatThread = {
  id: string;
  title: string;
  caseId: string;
  members: string[];
  createdBy: string;
  createdAt: string;
  messages: ChatMessage[];
  reads: Record<string, string>;
};

export type HearingCode = HearingLine["code"];

export type TranscriptLine = { id: string; at: string; offset: number; speaker: string; text: string };

export type Transcript = {
  id: string;
  caseId: string;
  code: HearingCode;
  startedAt: string;
  endedAt: string;
  lines: TranscriptLine[];
};

export const chatId = () => `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

const ago = (minutes: number) => new Date(Date.UTC(2026, 10, 24, 6, 0) - minutes * 60_000).toISOString();

export const SEED_CHATS: ChatThread[] = [
  {
    id: "case-1042",
    title: "SLH/2026/1042 · Noor Al Falasi",
    caseId: "1042",
    members: ["u1", "u2", "u5"],
    createdBy: "u2",
    createdAt: ago(300),
    reads: { u2: ago(20) },
    messages: [
      { id: "m1", from: "u2", text: "Respondent confirmed attendance for the first sitting. Bundle is on the file.", at: ago(240), files: [] },
      { id: "m2", from: "u5", text: "Thank you. Please ask the claimant for the statement of account up to October.", at: ago(200), files: [] },
      { id: "m3", from: "u2", text: "Requested. I will share it here once it arrives.", at: ago(20), files: [] },
      { id: "m3n", from: "u2", text: "Called the respondent's office: they prefer the afternoon slot. Not shared with the parties.", at: ago(15), files: [], kind: "note" },
    ],
  },
  {
    id: "t-desk",
    title: "Registry desk",
    caseId: "",
    members: ["u1", "u2", "u3", "u4"],
    createdBy: "u1",
    createdAt: ago(900),
    reads: {},
    messages: [
      { id: "m4", from: "u1", text: "New batch imported this morning. Please pick up the files for your emirates.", at: ago(600), files: [] },
      { id: "m5", from: "u3", text: "Abu Dhabi files picked up.", at: ago(540), files: [] },
    ],
  },
];

export const caseThreadId = (caseId: string) => `case-${caseId}`;

export const shared = (thread: ChatThread) => thread.messages.filter((message) => message.kind !== "note");

export function unread(thread: ChatThread, me: string) {
  const seen = thread.reads[me] ?? "";
  return shared(thread).filter((message) => message.from !== me && message.at > seen).length;
}

export const ACTIVITY_TYPES = ["followup", "call", "email", "document", "todo", "hearing"] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

/** A to-do scheduled on a case; `due` is a local calendar date (YYYY-MM-DD). */
export type PlannedActivity = {
  id: string;
  caseId: string;
  type: ActivityType;
  summary: string;
  note: string;
  due: string;
  assignee: string;
  createdBy: string;
  createdAt: string;
};

export function localDay(offset = 0, from = new Date()) {
  const date = new Date(from.getFullYear(), from.getMonth(), from.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function seedActivities(lender = "Wadi Finance"): PlannedActivity[] {
  const now = new Date().toISOString();
  return [
    { id: "a1", caseId: "1042", type: "hearing", summary: "Hearing — SLH/2026/1042", note: "Arbitration hearing for case SLH/2026/1042", due: localDay(-3), assignee: "u5", createdBy: "u2", createdAt: now },
    { id: "a2", caseId: "1042", type: "call", summary: "Confirm the respondent's slot", note: "", due: localDay(0), assignee: "u2", createdBy: "u2", createdAt: now },
    { id: "a3", caseId: "1042", type: "document", summary: "Statement of account up to October", note: `Requested from ${lender}`, due: localDay(4), assignee: "u2", createdBy: "u5", createdAt: now },
    { id: "a4", caseId: "1048", type: "followup", summary: "Follow up on the notice", note: "Check whether the respondent received notice 1.", due: localDay(1), assignee: "u2", createdBy: "u2", createdAt: now },
  ];
}
