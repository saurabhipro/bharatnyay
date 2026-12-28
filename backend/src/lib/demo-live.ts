import type { ChatThread } from "@/data/chat";
import { sampleInbox, type MailMessage } from "@/data/mail";
import type { User } from "@/data/masters";

/**
 * Sample content for the live desk sections that are not connected to the registry yet (mail, chat).
 * Every item is marked "Demo", is linked to no real case and to no real person, and lives only in memory:
 * nothing here is ever sent to the registry or kept in the browser.
 */

export const isDemoId = (id: string) => id.startsWith("demo-");

/** People who appear only in demo chats. Never added to the real user list. */
export const DEMO_PEOPLE: User[] = [
  { id: "demo-p1", name: "Priya Menon (demo)", email: "", phone: "", role: "case_manager", active: false, emirates: [], branches: [], lender: "", notes: "" },
  { id: "demo-p2", name: "Rahul Verma (demo)", email: "", phone: "", role: "case_manager", active: false, emirates: [], branches: [], lender: "", notes: "" },
  { id: "demo-p3", name: "Adv. Meera Iyer (demo)", email: "", phone: "", role: "arbitrator", active: false, emirates: [], branches: [], lender: "", notes: "" },
];

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

/** Shown to everyone on the desk; the reader is not a member, so no real person is tied to a demo thread. */
export function demoChats(): ChatThread[] {
  const members = DEMO_PEOPLE.map((person) => person.id);
  return [
    {
      id: "demo-t-desk",
      title: "Demo · Registry desk",
      caseId: "",
      members,
      createdBy: "demo-p1",
      createdAt: ago(900),
      reads: {},
      messages: [
        { id: "demo-m1", from: "demo-p1", text: "New batch imported this morning. Please pick up the files for your branches.", at: ago(600), files: [] },
        { id: "demo-m2", from: "demo-p2", text: "Delhi and Gurugram files picked up.", at: ago(540), files: [] },
        { id: "demo-m3", from: "demo-p1", text: "Thanks. Notice 1 for the Mumbai files goes out today.", at: ago(120), files: [] },
      ],
    },
    {
      id: "demo-t-panel",
      title: "Demo · Hearing list for Friday",
      caseId: "",
      members,
      createdBy: "demo-p3",
      createdAt: ago(300),
      reads: {},
      messages: [
        { id: "demo-m4", from: "demo-p3", text: "Please keep the 10:00–12:00 slots on Friday for the first hearings.", at: ago(240), files: [] },
        { id: "demo-m5", from: "demo-p1", text: "Done. Six hearings are listed; the video links go with the notices.", at: ago(200), files: [] },
      ],
    },
  ];
}

export function demoMail(): MailMessage[] {
  return sampleInbox({
    name: "Rakesh Sharma",
    email: "rakesh.sharma@example.in",
    hearingCase: "DEMO/2026/0001",
    lenderName: "Demo Finance Ltd",
    lenderEmail: "ops@demofinance.example.in",
    arbitrator: "Adv. Meera Iyer",
    other: "Sunita Rao",
    otherEmail: "sunita.rao@example.in",
    otherLoan: "DEMO-LN-2045",
  }).map((item) => ({
    ...item,
    id: `demo-${item.id}`,
    caseId: "",
    subject: `Demo · ${item.subject.replace(/SLH\/2026\//g, "DEMO/2026/")}`,
    body: item.body.replace(/SLH\/2026\//g, "DEMO/2026/"),
    attachments: item.attachments.map((file) => ({ ...file, name: file.name.replace(/^SLH-/, "DEMO-") })),
  }));
}
