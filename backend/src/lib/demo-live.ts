import { SULHE } from "@/lib/site";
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
export const DEMO_PEOPLE: User[] = SULHE ? [
  { id: "demo-p1", name: "Hessa Al Mazrouei (demo)", email: "", phone: "", role: "case_manager", active: false, emirates: [], branches: [], lender: "", notes: "" },
  { id: "demo-p2", name: "Omar Al Suwaidi (demo)", email: "", phone: "", role: "case_manager", active: false, emirates: [], branches: [], lender: "", notes: "" },
  { id: "demo-p3", name: "Layla Al Hashimi (demo)", email: "", phone: "", role: "arbitrator", active: false, emirates: [], branches: [], lender: "", notes: "" },
] : [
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
        { id: "demo-m1", from: "demo-p1", text: SULHE ? "New cases came in this morning. Please pick up the files for your desks." : "New batch imported this morning. Please pick up the files for your branches.", at: ago(600), files: [] },
        { id: "demo-m2", from: "demo-p2", text: SULHE ? "Abu Dhabi files picked up." : "Delhi and Gurugram files picked up.", at: ago(540), files: [] },
        { id: "demo-m3", from: "demo-p1", text: SULHE ? "Thanks. Notice 1 for the Dubai files goes out today." : "Thanks. Notice 1 for the Mumbai files goes out today.", at: ago(120), files: [] },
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
  if (SULHE) return sulheMail();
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

/** The three accounts that src/server/scripts/demo.ts makes. They are public on purpose and open invented data only. */
export const DEMO_PASSWORD = "Sulhe-Demo-2026";
export const DEMO_LOGINS = [
  { email: "admin@sulhe.example", role: "super_admin" },
  { email: "manager@sulhe.example", role: "case_manager" },
  { email: "arbitrator@sulhe.example", role: "arbitrator" },
] as const;

function sulheMail(): MailMessage[] {
  const registry = "registry@sulhe.example";
  const item = (n: number, minutes: number, fromName: string, from: string, subject: string, body: string, more: Partial<MailMessage> = {}): MailMessage => ({
    id: `demo-s${n}`, folder: "inbox", from, fromName, to: registry, cc: "", subject: `Demo · ${subject}`, body, date: ago(minutes), read: false, starred: false, caseId: "", attachments: [], status: "received", messageId: `<demo-s${n}@sulhe.example>`, inReplyTo: "", ...more,
  });
  return [
    item(1, 95, "Noor Al Falasi", "noor.al.falasi@respondent.sulhe.example", "Re: Hearing 1", "Dear Registry,\n\nThank you for the notice. I will join the video hearing. Could you please share the link again and confirm whether a family member may help me with translation?\n\nKind regards,\nNoor Al Falasi"),
    item(2, 260, "Wadi Finance", "legal@wadi.sulhe.example", "Statement of account", "Hello,\n\nPlease find attached the statement of account you asked for before the hearing.\n\nWadi Finance, Legal", { attachments: [{ name: "Statement-of-account.pdf", size: 18432 }] }),
    item(3, 1500, "Khalid Bin Darwish", "khalid.bin.darwish@respondent.sulhe.example", "Settlement proposal", "Good afternoon,\n\nI received Notice 1. I would like to settle the balance in four monthly instalments. Please let me know whether the claimant will consider this.\n\nRegards,\nKhalid Bin Darwish"),
    item(4, 1720, "Layla Al Hashimi", "arbitrator@sulhe.example", "Interim order draft", "Dear Registry,\n\nI have read the file for Hearing 3. Please prepare the interim order: the respondent files a written answer within 14 days. I will sign when the draft is ready.\n\nLayla Al Hashimi", { read: true }),
    item(5, 2900, "Sulhe Registry", registry, "Hearing 1", "Dear Noor Al Falasi,\n\nYour first hearing will be held by video. The notice is attached.\n\nSulhe Registry", { folder: "sent", to: "noor.al.falasi@respondent.sulhe.example", read: true, status: "simulated", attachments: [{ name: "Hearing-1-notice.pdf", size: 4210 }] }),
  ];
}
