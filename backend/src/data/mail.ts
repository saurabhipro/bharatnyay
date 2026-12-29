import { BRAND_LATIN } from "@/lib/brand";
export type SmtpConfig = {
  host: string;
  port: number;
  security: "ssl" | "starttls" | "none";
  user: string;
  pass: string;
  fromName: string;
  fromEmail: string;
  replyTo: string;
};

export type ImapConfig = {
  enabled: boolean;
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
};

export type MailConfig = { smtp: SmtpConfig; imap: ImapConfig };

export const DEFAULT_MAIL: MailConfig = {
  smtp: { host: "", port: 587, security: "starttls", user: "", pass: "", fromName: `${BRAND_LATIN} Registry`, fromEmail: "", replyTo: "" },
  imap: { enabled: false, host: "", port: 993, secure: true, user: "", pass: "" },
};

export type MailFolder = "inbox" | "sent" | "trash";

export type MailAttachment = { name: string; size: number };

export type MailMessage = {
  id: string;
  folder: MailFolder;
  from: string;
  fromName: string;
  to: string;
  cc: string;
  subject: string;
  body: string;
  date: string;
  read: boolean;
  starred: boolean;
  caseId: string;
  attachments: MailAttachment[];
  status: "received" | "sent" | "simulated" | "failed";
  messageId: string;
  inReplyTo: string;
  error?: string;
};

export type OutgoingMail = {
  to: string;
  cc: string;
  subject: string;
  body: string;
  caseId: string;
  inReplyTo: string;
  attachments: { name: string; base64: string; size: number }[];
};

export function smtpReady(config: SmtpConfig) {
  return Boolean(config.host && config.port && (config.fromEmail || config.user));
}

function message(partial: Partial<MailMessage> & Pick<MailMessage, "id" | "from" | "fromName" | "subject" | "body" | "date">): MailMessage {
  return {
    folder: "inbox",
    to: "registry@bharatnyay.example",
    cc: "",
    read: false,
    starred: false,
    caseId: "",
    attachments: [],
    status: "received",
    messageId: `<${partial.id}@seed.bharatnyay.example>`,
    inReplyTo: "",
    ...partial,
  };
}

export const SEED_MAIL: MailMessage[] = [
  message({
    id: "m-seed-1",
    from: "noor.al.falasi@example.ae",
    fromName: "Noor Al Falasi",
    subject: "Re: Hearing 1 | Case SLH/2026/1042",
    caseId: "1042",
    date: "2026-11-24T07:42:00.000Z",
    body: "Dear Registry,\n\nThank you for the notice. I will join the video hearing on 24 Nov. Could you please share the link again and confirm whether I may bring a family member to translate?\n\nKind regards,\nNoor Al Falasi",
  }),
  message({
    id: "m-seed-2",
    from: "ops@wadi.example",
    fromName: "Wadi Finance Ops",
    subject: "Batch B-2026-016 — revised balances",
    date: "2026-11-24T05:10:00.000Z",
    attachments: [{ name: "B-2026-016-balances.xlsx", size: 18432 }],
    body: "Hello team,\n\nPlease find attached revised principal outstanding figures for batch B-2026-016. Two accounts have partially settled and should be updated before Notice 2 is issued.\n\nThanks,\nWadi Finance Operations",
  }),
  message({
    id: "m-seed-3",
    from: "khalid.darwish@example.ae",
    fromName: "Khalid Bin Darwish",
    subject: "Settlement proposal for facility 50019002",
    caseId: "1048",
    date: "2026-11-23T16:25:00.000Z",
    body: "Good afternoon,\n\nI received Notice 1. I would like to propose settling the balance in four monthly instalments starting December. Please let me know whether the claimant will consider this before the hearing.\n\nRegards,\nKhalid",
  }),
  message({
    id: "m-seed-4",
    from: "layla@panel.example",
    fromName: "Layla Al Hashimi",
    subject: "Interim order draft — SLH/2026/1093",
    caseId: "1093",
    date: "2026-11-23T09:05:00.000Z",
    read: true,
    body: "Dear Registrar,\n\nI have reviewed the file for Hearing 3. Please prepare the interim order directing the respondent to file a statement of means within 14 days. I will sign once the draft is ready.\n\nBest,\nLayla Al Hashimi",
  }),
  message({
    id: "m-seed-5",
    from: "finance@bharatnyay.example",
    fromName: "Accounts Desk",
    subject: "November invoices ready for review",
    date: "2026-11-22T11:30:00.000Z",
    read: true,
    body: "Hi,\n\nThe November invoice run is ready. 34 invoices are outstanding; please confirm whether postal charges for Notice 1 should be grouped per lender.\n\nAccounts Desk",
  }),
  message({
    id: "m-seed-6",
    folder: "sent",
    from: "registry@bharatnyay.example",
    fromName: "BharatNyay Registry",
    to: "noor.al.falasi@example.ae",
    subject: "Hearing 1 | Case SLH/2026/1042",
    caseId: "1042",
    date: "2026-11-18T08:00:00.000Z",
    read: true,
    status: "simulated",
    attachments: [{ name: "SLH-2026-1042-Hearing-1-notice.pdf", size: 4210 }],
    body: "Dear Noor Al Falasi,\n\nYour first hearing in case SLH/2026/1042 is listed for 24 Nov 2026 by video. Please find the notice attached.\n\nBharatNyay Registry",
  }),
];

/** Inbox rewritten around the loaded sample, so names match the UAE or India set. */
export function sampleInbox(party: { name: string; email: string; lenderName: string; lenderEmail: string; arbitrator: string; other: string; otherEmail: string; otherLoan: string; hearingCase: string }) {
  return [
    message({
      id: "m-seed-1",
      from: party.email,
      fromName: party.name,
      subject: `Re: Hearing 1 | Case ${party.hearingCase}`,
      caseId: "1042",
      date: "2026-11-24T07:42:00.000Z",
      body: `Dear Registry,\n\nThank you for the notice. I will join the video hearing on 24 Nov. Could you please share the link again?\n\nKind regards,\n${party.name}`,
    }),
    message({
      id: "m-seed-2",
      from: party.lenderEmail,
      fromName: party.lenderName,
      subject: "Batch B-2026-016 — revised balances",
      date: "2026-11-24T05:10:00.000Z",
      attachments: [{ name: "B-2026-016-balances.xlsx", size: 18432 }],
      body: `Hello team,\n\nPlease find attached revised principal outstanding figures for batch B-2026-016.\n\nThanks,\n${party.lenderName}`,
    }),
    message({
      id: "m-seed-3",
      from: party.otherEmail,
      fromName: party.other,
      subject: `Settlement proposal for facility ${party.otherLoan}`,
      caseId: "1048",
      date: "2026-11-23T16:25:00.000Z",
      body: `Good afternoon,\n\nI received Notice 1. I would like to propose settling the balance in four monthly instalments starting December.\n\nRegards,\n${party.other}`,
    }),
    message({
      id: "m-seed-4",
      from: "panel@bharatnyay.example",
      fromName: party.arbitrator,
      subject: "Interim order draft — SLH/2026/1093",
      caseId: "1093",
      date: "2026-11-23T09:05:00.000Z",
      read: true,
      body: `Dear Registrar,\n\nI have reviewed the file for Hearing 3. Please prepare the interim order directing the respondent to file a statement of means within 14 days.\n\nBest,\n${party.arbitrator}`,
    }),
    message({
      id: "m-seed-5",
      from: "finance@bharatnyay.example",
      fromName: "Accounts Desk",
      subject: "November invoices ready for review",
      date: "2026-11-22T11:30:00.000Z",
      read: true,
      body: "Hi,\n\nThe November invoice run is ready. 34 invoices are outstanding; please confirm whether postal charges for Notice 1 should be grouped per lender.\n\nAccounts Desk",
    }),
    message({
      id: "m-seed-6",
      folder: "sent",
      from: "registry@bharatnyay.example",
      fromName: "BharatNyay Registry",
      to: party.email,
      subject: `Hearing 1 | Case ${party.hearingCase}`,
      caseId: "1042",
      date: "2026-11-18T08:00:00.000Z",
      read: true,
      status: "simulated",
      attachments: [{ name: "SLH-2026-1042-Hearing-1-notice.pdf", size: 4210 }],
      body: `Dear ${party.name},\n\nYour first hearing in case ${party.hearingCase} is listed for 24 Nov 2026 by video. Please find the notice attached.\n\nBharatNyay Registry`,
    }),
  ];
}
