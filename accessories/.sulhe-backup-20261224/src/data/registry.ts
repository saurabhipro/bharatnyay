import { documentIndex } from "@/lib/docno";
import { earliestArbitrator, formatWhen } from "@/lib/slots";

export const MILESTONES = [
  "commencement",
  "notice_1",
  "notice_2",
  "notice_3",
  "hearing_1",
  "hearing_2",
  "hearing_3",
  "award",
] as const;

export type MilestoneCode = (typeof MILESTONES)[number];

export const milestoneName: Record<"en" | "ar", Record<MilestoneCode, string>> = {
  en: {
    commencement: "Start",
    notice_1: "Notice 1",
    notice_2: "Notice 2",
    notice_3: "Notice 3",
    hearing_1: "Hearing 1",
    hearing_2: "Hearing 2",
    hearing_3: "Hearing 3",
    award: "Award",
  },
  ar: {
    commencement: "البداية",
    notice_1: "الإخطار 1",
    notice_2: "الإخطار 2",
    notice_3: "الإخطار 3",
    hearing_1: "الجلسة 1",
    hearing_2: "الجلسة 2",
    hearing_3: "الجلسة 3",
    award: "الحكم",
  },
};

/** Postal proof-of-delivery accrues a charge on these stages, as in the Odoo workflow. */
export const POSTAL_BILLING: MilestoneCode[] = ["notice_1", "hearing_1", "award"];

const BILL_ON_EXIT: MilestoneCode[] = ["notice_2", "notice_3", "hearing_2", "hearing_3"];

const FEES: Record<MilestoneCode, number> = {
  commencement: 0,
  notice_1: 1600,
  notice_2: 1850,
  notice_3: 2100,
  hearing_1: 2400,
  hearing_2: 4200,
  hearing_3: 4800,
  award: 2500,
};

const INDIA_FEES: Record<MilestoneCode, number> = {
  commencement: 0,
  notice_1: 12000,
  notice_2: 15000,
  notice_3: 18000,
  hearing_1: 25000,
  hearing_2: 40000,
  hearing_3: 48000,
  award: 22000,
};

export type DatasetKey = "uae" | "in";

type LocaleProfile = {
  country: string;
  domain: string;
  governing: string;
  firms: [string, string];
  inPerson: string;
  fees: Record<MilestoneCode, number>;
  seat: (branch: string, place: string) => string;
  phone: (id: string) => string;
};

export type PodState = "na" | "pending" | "done" | "returned";
export type ChargeStatus = "unbilled" | "invoiced" | "paid";

export type NoticeLine = {
  code: "notice_1" | "notice_2" | "notice_3";
  mode: string;
  sent: string;
  sentBy: string;
  subject: string;
  pod: PodState;
  slip?: string;
};

export type HearingLine = {
  code: "hearing_1" | "hearing_2" | "hearing_3";
  when: string;
  mode: string;
  outcome: string;
  pod: PodState;
  slip?: string;
  /** Held for this arbitrator even before the sitting is listed. */
  booked?: boolean;
};

/** How the arbitrator got onto the file. Empty means nobody has chosen yet. */
export type Appointment = "" | "claimant" | "institution";

export type InterimOrder = { title: string; date: string; pod: PodState; body?: string };
export type AwardDoc = { title: string; date: string; pod: PodState; slip?: string; body?: string };

export type Charge = {
  milestone: MilestoneCode;
  label: string;
  amount: number;
  status: ChargeStatus;
};

export type Activity = { when: string; text: string; at?: string };

export const UPLOAD_CATEGORIES = ["Evidence", "Pleading", "Correspondence", "Identity", "Statement of account", "Other"] as const;
export type UploadCategory = (typeof UPLOAD_CATEGORIES)[number];

export type CaseUpload = {
  id: string;
  name: string;
  size: number;
  type: string;
  category: UploadCategory;
  note: string;
  uploadedBy: string;
  uploadedAt: string;
  /** Workflow step this file was uploaded for. Submit stays closed until that step has one. */
  flowNodeId?: string;
};

export type CaseFile = {
  id: string;
  caseNumber: string;
  batch: string;
  loanNumber: string;
  customer: string;
  location: string;
  emirate: string;
  region: string;
  branch: string;
  product: string;
  financed: number;
  pos: number;
  claim: number;
  milestone: MilestoneCode;
  /** Bank this file belongs to. Empty until tenants are settled. */
  tenantId?: string;
  /** Step on the bank process this file was opened under. Empty on the original sample. */
  stageId?: string;
  /** Current element in the imported BPMN. Empty until the case workflow is moved. */
  flowNodeId?: string;
  /** BPMN elements this case has already entered, including branches visited by the coverage run. */
  flowVisited?: string[];
  caseManager: string;
  arbitrator: string;
  appointment?: Appointment;
  /** Notice stages the file passed without issuing, when it went straight to a hearing. */
  skipped?: MilestoneCode[];
  lawFirm: string;
  lender: string;
  language: string;
  email: string;
  phone: string;
  address: string;
  tenure: string;
  agreement: string;
  seat: string;
  governing: string;
  pathway: string;
  claimant: string;
  deliveryDate: string;
  locked: boolean;
  notices: NoticeLine[];
  hearings: HearingLine[];
  interim: InterimOrder[];
  awards: AwardDoc[];
  charges: Charge[];
  activity: Activity[];
  files?: CaseUpload[];
  updated: string;
};

type Seed = {
  id: string;
  customer: string;
  location: string;
  emirate: string;
  region: string;
  branch: string;
  product: string;
  financed: number;
  pos: number;
  milestone: MilestoneCode;
  manager: string;
  arbitrator: string;
  lender: string;
  batch: string;
  loan: string;
  language: string;
  delivered?: boolean;
  email?: string;
  phone?: string;
};

const SEEDS: Seed[] = [
  { id: "1042", customer: "Noor Al Falasi", location: "Dubai Marina", emirate: "Dubai", region: "Dubai", branch: "DIFC Desk", product: "Personal finance", financed: 180000, pos: 142500, milestone: "hearing_1", manager: "Hessa Al Mazrouei", arbitrator: "Layla Al Hashimi", lender: "Wadi Finance", batch: "B-2026-014", loan: "50018421", language: "Both" },
  { id: "1048", customer: "Khalid Bin Darwish", location: "Al Zahiyah", emirate: "Abu Dhabi", region: "Abu Dhabi", branch: "Abu Dhabi Desk", product: "Auto finance", financed: 96000, pos: 71400, milestone: "notice_1", manager: "Omar Al Suwaidi", arbitrator: "", lender: "Sahel Credit", batch: "B-2026-014", loan: "50019002", language: "Arabic" },
  { id: "1055", customer: "Amina Al Suwaidi", location: "Al Majaz", emirate: "Sharjah", region: "Northern Emirates", branch: "Sharjah Desk", product: "SME facility", financed: 420000, pos: 388000, milestone: "notice_2", manager: "Maryam Al Ketbi", arbitrator: "", lender: "Wadi Finance", batch: "B-2026-015", loan: "50020114", language: "Arabic", delivered: true },
  { id: "1061", customer: "Yusuf Rahman", location: "Jumeirah Lakes", emirate: "Dubai", region: "Dubai", branch: "DIFC Desk", product: "Home finance", financed: 910000, pos: 802000, milestone: "award", manager: "Hessa Al Mazrouei", arbitrator: "Samir Haddad", lender: "Noor Consumer", batch: "B-2026-011", loan: "50008841", language: "English", delivered: true },
  { id: "1074", customer: "Lina Haddad", location: "Business Bay", emirate: "Dubai", region: "Dubai", branch: "DIFC Desk", product: "Personal finance", financed: 64000, pos: 51200, milestone: "notice_3", manager: "Omar Al Suwaidi", arbitrator: "", lender: "Sahel Credit", batch: "B-2026-015", loan: "50021490", language: "English", delivered: true },
  { id: "1080", customer: "Tariq Al Zaabi", location: "Al Ain", emirate: "Abu Dhabi", region: "Abu Dhabi", branch: "Abu Dhabi Desk", product: "Auto finance", financed: 125000, pos: 98000, milestone: "hearing_2", manager: "Maryam Al Ketbi", arbitrator: "Noura Al Shamsi", lender: "Wadi Finance", batch: "B-2026-012", loan: "50013308", language: "Both", delivered: true },
  { id: "1088", customer: "Sara Al Mansoori", location: "Al Khan", emirate: "Sharjah", region: "Northern Emirates", branch: "Sharjah Desk", product: "SME facility", financed: 260000, pos: 241000, milestone: "commencement", manager: "", arbitrator: "", lender: "Noor Consumer", batch: "B-2026-016", loan: "50022871", language: "Arabic" },
  { id: "1093", customer: "Omar Farouk", location: "Al Nahyan", emirate: "Abu Dhabi", region: "Abu Dhabi", branch: "Abu Dhabi Desk", product: "Personal finance", financed: 54000, pos: 47600, milestone: "hearing_3", manager: "Hessa Al Mazrouei", arbitrator: "Layla Al Hashimi", lender: "Sahel Credit", batch: "B-2026-012", loan: "50014155", language: "English", delivered: true },
  { id: "1102", customer: "Huda Al Kaabi", location: "Deira", emirate: "Dubai", region: "Dubai", branch: "DIFC Desk", product: "Home finance", financed: 740000, pos: 690000, milestone: "award", manager: "Omar Al Suwaidi", arbitrator: "Noura Al Shamsi", lender: "Wadi Finance", batch: "B-2026-011", loan: "50007620", language: "Arabic" },
  { id: "1108", customer: "James Okonkwo", location: "Ajman Corniche", emirate: "Ajman", region: "Northern Emirates", branch: "Sharjah Desk", product: "Auto finance", financed: 88000, pos: 63200, milestone: "notice_1", manager: "Maryam Al Ketbi", arbitrator: "", lender: "Noor Consumer", batch: "B-2026-016", loan: "50023004", language: "English", delivered: true },
  { id: "1114", customer: "Priya Nair", location: "Al Qasimia", emirate: "Sharjah", region: "Northern Emirates", branch: "Sharjah Desk", product: "Personal finance", financed: 41000, pos: 33800, milestone: "hearing_1", manager: "Hessa Al Mazrouei", arbitrator: "Samir Haddad", lender: "Sahel Credit", batch: "B-2026-014", loan: "50018877", language: "English", delivered: true },
  { id: "1120", customer: "Hassan Al Blooshi", location: "Mussafah", emirate: "Abu Dhabi", region: "Abu Dhabi", branch: "Abu Dhabi Desk", product: "SME facility", financed: 510000, pos: 455000, milestone: "notice_2", manager: "Omar Al Suwaidi", arbitrator: "", lender: "Wadi Finance", batch: "B-2026-015", loan: "50021933", language: "Arabic" },
  { id: "1126", customer: "Maya Chen", location: "Dubai Hills", emirate: "Dubai", region: "Dubai", branch: "DIFC Desk", product: "Home finance", financed: 1200000, pos: 1104000, milestone: "award", manager: "Maryam Al Ketbi", arbitrator: "Layla Al Hashimi", lender: "Noor Consumer", batch: "B-2026-011", loan: "50006218", language: "English", delivered: true },
  { id: "1131", customer: "Adel Al Shamsi", location: "Ras Al Khaimah", emirate: "Ras Al Khaimah", region: "Northern Emirates", branch: "Sharjah Desk", product: "Auto finance", financed: 77000, pos: 54000, milestone: "hearing_2", manager: "Hessa Al Mazrouei", arbitrator: "Samir Haddad", lender: "Sahel Credit", batch: "B-2026-012", loan: "50015002", language: "Both", delivered: true },
  { id: "1138", customer: "Rania Boutros", location: "Al Warqa", emirate: "Dubai", region: "Dubai", branch: "DIFC Desk", product: "Personal finance", financed: 36000, pos: 29100, milestone: "commencement", manager: "", arbitrator: "", lender: "Wadi Finance", batch: "B-2026-016", loan: "50023190", language: "English" },
  { id: "1144", customer: "Faris Al Muhairi", location: "Khalidiya", emirate: "Abu Dhabi", region: "Abu Dhabi", branch: "Abu Dhabi Desk", product: "SME facility", financed: 330000, pos: 276000, milestone: "notice_3", manager: "Maryam Al Ketbi", arbitrator: "", lender: "Noor Consumer", batch: "B-2026-015", loan: "50022108", language: "Arabic", delivered: true },
];

/** Same files and stages as the UAE set, with fictional Indian parties, cities and rupee balances. */
const INDIA_SEEDS: Seed[] = [
  { id: "1042", customer: "Ananya Iyer", location: "Bandra West", emirate: "Maharashtra", region: "West", branch: "Mumbai Desk", product: "Personal finance", financed: 1800000, pos: 1425000, milestone: "hearing_1", manager: "Meera Kulkarni", arbitrator: "Arjun Deshmukh", lender: "Narmada Finance", batch: "B-2026-014", loan: "50018421", language: "Both" },
  { id: "1048", customer: "Rohan Malhotra", location: "Connaught Place", emirate: "Delhi", region: "North", branch: "Delhi Desk", product: "Auto finance", financed: 960000, pos: 714000, milestone: "notice_1", manager: "Vikram Shah", arbitrator: "", lender: "Deccan Credit", batch: "B-2026-014", loan: "50019002", language: "Hindi" },
  { id: "1055", customer: "Fatima Qureshi", location: "Koramangala", emirate: "Karnataka", region: "South", branch: "Bengaluru Desk", product: "SME facility", financed: 4200000, pos: 3880000, milestone: "notice_2", manager: "Kavya Reddy", arbitrator: "", lender: "Narmada Finance", batch: "B-2026-015", loan: "50020114", language: "English", delivered: true },
  { id: "1061", customer: "Arvind Rao", location: "Andheri", emirate: "Maharashtra", region: "West", branch: "Mumbai Desk", product: "Home finance", financed: 9100000, pos: 8020000, milestone: "award", manager: "Meera Kulkarni", arbitrator: "Neel Kapoor", lender: "Kaveri Consumer", batch: "B-2026-011", loan: "50008841", language: "English", delivered: true },
  { id: "1074", customer: "Diya Menon", location: "Powai", emirate: "Maharashtra", region: "West", branch: "Mumbai Desk", product: "Personal finance", financed: 640000, pos: 512000, milestone: "notice_3", manager: "Vikram Shah", arbitrator: "", lender: "Deccan Credit", batch: "B-2026-015", loan: "50021490", language: "English", delivered: true },
  { id: "1080", customer: "Kabir Joshi", location: "Kothrud", emirate: "Maharashtra", region: "West", branch: "Mumbai Desk", product: "Auto finance", financed: 1250000, pos: 980000, milestone: "hearing_2", manager: "Kavya Reddy", arbitrator: "Isha Banerjee", lender: "Narmada Finance", batch: "B-2026-012", loan: "50013308", language: "Both", delivered: true },
  { id: "1088", customer: "Sneha Reddy", location: "Indiranagar", emirate: "Karnataka", region: "South", branch: "Bengaluru Desk", product: "SME facility", financed: 2600000, pos: 2410000, milestone: "commencement", manager: "", arbitrator: "", lender: "Kaveri Consumer", batch: "B-2026-016", loan: "50022871", language: "English" },
  { id: "1093", customer: "Imran Qureshi", location: "Karol Bagh", emirate: "Delhi", region: "North", branch: "Delhi Desk", product: "Personal finance", financed: 540000, pos: 476000, milestone: "hearing_3", manager: "Meera Kulkarni", arbitrator: "Arjun Deshmukh", lender: "Deccan Credit", batch: "B-2026-012", loan: "50014155", language: "Hindi", delivered: true },
  { id: "1102", customer: "Pooja Nair", location: "Dadar", emirate: "Maharashtra", region: "West", branch: "Mumbai Desk", product: "Home finance", financed: 7400000, pos: 6900000, milestone: "award", manager: "Vikram Shah", arbitrator: "Isha Banerjee", lender: "Narmada Finance", batch: "B-2026-011", loan: "50007620", language: "English" },
  { id: "1108", customer: "Daniel Fernandes", location: "Navrangpura", emirate: "Gujarat", region: "West", branch: "Mumbai Desk", product: "Auto finance", financed: 880000, pos: 632000, milestone: "notice_1", manager: "Kavya Reddy", arbitrator: "", lender: "Kaveri Consumer", batch: "B-2026-016", loan: "50023004", language: "English", delivered: true },
  { id: "1114", customer: "Priya Nair", location: "T Nagar", emirate: "Tamil Nadu", region: "South", branch: "Bengaluru Desk", product: "Personal finance", financed: 410000, pos: 338000, milestone: "hearing_1", manager: "Meera Kulkarni", arbitrator: "Neel Kapoor", lender: "Deccan Credit", batch: "B-2026-014", loan: "50018877", language: "English", delivered: true },
  { id: "1120", customer: "Harsh Patel", location: "Hadapsar", emirate: "Maharashtra", region: "West", branch: "Mumbai Desk", product: "SME facility", financed: 5100000, pos: 4550000, milestone: "notice_2", manager: "Vikram Shah", arbitrator: "", lender: "Narmada Finance", batch: "B-2026-015", loan: "50021933", language: "Hindi" },
  { id: "1126", customer: "Meera Krishnan", location: "Juhu", emirate: "Maharashtra", region: "West", branch: "Mumbai Desk", product: "Home finance", financed: 12000000, pos: 11040000, milestone: "award", manager: "Kavya Reddy", arbitrator: "Arjun Deshmukh", lender: "Kaveri Consumer", batch: "B-2026-011", loan: "50006218", language: "English", delivered: true },
  { id: "1131", customer: "Aditya Sharma", location: "C Scheme", emirate: "Rajasthan", region: "North", branch: "Delhi Desk", product: "Auto finance", financed: 770000, pos: 540000, milestone: "hearing_2", manager: "Meera Kulkarni", arbitrator: "Neel Kapoor", lender: "Deccan Credit", batch: "B-2026-012", loan: "50015002", language: "Both", delivered: true },
  { id: "1138", customer: "Rhea D'Souza", location: "Worli", emirate: "Maharashtra", region: "West", branch: "Mumbai Desk", product: "Personal finance", financed: 360000, pos: 291000, milestone: "commencement", manager: "", arbitrator: "", lender: "Narmada Finance", batch: "B-2026-016", loan: "50023190", language: "English" },
  { id: "1144", customer: "Farhan Siddiqui", location: "Lajpat Nagar", emirate: "Delhi", region: "North", branch: "Delhi Desk", product: "SME facility", financed: 3300000, pos: 2760000, milestone: "notice_3", manager: "Kavya Reddy", arbitrator: "", lender: "Kaveri Consumer", batch: "B-2026-015", loan: "50022108", language: "Hindi", delivered: true },
];

const UAE_PROFILE: LocaleProfile = {
  country: "United Arab Emirates",
  domain: "example.ae",
  governing: "Federal Law No. 6 of 2018 on Arbitration",
  firms: ["Bayt & Co.", "Qasr Chambers"],
  inPerson: "In person · DIFC",
  fees: FEES,
  seat: (branch, place) => (branch === "DIFC Desk" ? "DIFC, Dubai" : place),
  phone: (id) => `+971 50 ${(id + "4821").slice(0, 3)} ${(id + "4821").slice(3, 7)}`,
};

const INDIA_PROFILE: LocaleProfile = {
  country: "India",
  domain: "example.in",
  governing: "Arbitration and Conciliation Act, 1996",
  firms: ["Mehra & Associates", "Coastal Chambers"],
  inPerson: "In person · Mumbai",
  fees: INDIA_FEES,
  seat: (branch, place) => (branch === "Mumbai Desk" ? "Mumbai" : branch === "Delhi Desk" ? "New Delhi" : place),
  phone: (id) => `+91 98${id.slice(0, 3)} ${id.slice(1)}0`,
};

function atLeast(current: MilestoneCode, code: MilestoneCode) {
  return MILESTONES.indexOf(current) >= MILESTONES.indexOf(code);
}

/** Notice 2, Notice 3, Hearing 2 and Hearing 3 are optional. A later stage does not mean they happened. */
function stepTaken(current: MilestoneCode, code: MilestoneCode) {
  if (!atLeast(current, code)) return false;
  if (code === "notice_2") return current === "notice_2" || current === "notice_3";
  if (code === "notice_3") return current === "notice_3";
  if (code === "hearing_2") return current === "hearing_2" || current === "hearing_3";
  if (code === "hearing_3") return current === "hearing_3";
  return true;
}

function linePod(current: MilestoneCode, code: MilestoneCode, billing: boolean, delivered: boolean): PodState {
  if (!atLeast(current, code)) return "na";
  if (billing && MILESTONES.indexOf(current) === MILESTONES.indexOf(code) && !delivered) return "pending";
  return "done";
}

function build(seed: Seed, index: number, profile: LocaleProfile = UAE_PROFILE): CaseFile {
  const delivered = Boolean(seed.delivered);
  const notices: NoticeLine[] = (["notice_1", "notice_2", "notice_3"] as const).map((code, i) => {
    const sent = code === "notice_1" ? atLeast(seed.milestone, code) : stepTaken(seed.milestone, code);
    return {
      code,
      mode: i === 0 ? "Registered post" : "Email and registered post",
      sent: sent ? `${4 + i} Nov 2026` : "",
      sentBy: sent ? "Registry" : "",
      subject: sent ? `${milestoneName.en[code]} · Facility ${seed.loan}` : "",
      pod: sent ? linePod(seed.milestone, code, code === "notice_1", delivered) : "na",
    };
  });
  const hearings: HearingLine[] = (["hearing_1", "hearing_2", "hearing_3"] as const).map((code, i) => {
    const current = seed.milestone === code;
    const heard =
      (code === "hearing_1" && atLeast(seed.milestone, "hearing_2")) || (code === "hearing_2" && seed.milestone === "hearing_3");
    const used = current || heard;
    return {
      code,
      when: i === 0 ? "24 Nov 2026, 10:30" : i === 1 ? "2 Dec 2026, 11:00" : "16 Dec 2026, 09:30",
      mode: i === 2 ? profile.inPerson : "Video",
      outcome: current ? "Listed" : heard ? "Heard" : "",
      pod: used ? linePod(seed.milestone, code, code === "hearing_1", delivered) : "na",
    };
  });
  const awards: AwardDoc[] = [
    {
      title: "Final award",
      date: seed.milestone === "award" ? "18 Nov 2026" : "",
      pod: linePod(seed.milestone, "award", true, delivered),
    },
  ];
  const interim: InterimOrder[] = [
    {
      title: "Interim order 1",
      date: atLeast(seed.milestone, "hearing_2") ? "3 Dec 2026" : "",
      pod: atLeast(seed.milestone, "hearing_2") ? "done" : "na",
    },
  ];

  const charges: Charge[] = [];
  for (const code of BILL_ON_EXIT) {
    if (stepTaken(seed.milestone, code) && MILESTONES.indexOf(seed.milestone) > MILESTONES.indexOf(code)) {
      const paid = seed.milestone === "award" && code !== "hearing_3";
      charges.push({
        milestone: code,
        label: `${milestoneName.en[code]} fee`,
        amount: profile.fees[code],
        status: paid ? "paid" : MILESTONES.indexOf(seed.milestone) >= MILESTONES.indexOf("hearing_1") ? "invoiced" : "unbilled",
      });
    }
  }
  for (const code of POSTAL_BILLING) {
    const pod =
      code === "notice_1" ? notices[0].pod : code === "hearing_1" ? hearings[0].pod : awards[0].pod;
    if (pod === "done") {
      charges.push({
        milestone: code,
        label: `${milestoneName.en[code]} postage`,
        amount: profile.fees[code],
        status: code === "award" ? "unbilled" : "invoiced",
      });
    }
  }

  return {
    id: seed.id,
    caseNumber: `SLH/2026/${seed.id}`,
    batch: seed.batch,
    loanNumber: seed.loan,
    customer: seed.customer,
    location: seed.location,
    emirate: seed.emirate,
    region: seed.region,
    branch: seed.branch,
    product: seed.product,
    financed: seed.financed,
    pos: seed.pos,
    claim: Math.round(seed.pos * 1.08),
    milestone: seed.milestone,
    caseManager: seed.manager,
    arbitrator: seed.arbitrator,
    lawFirm: profile.firms[index % 2],
    lender: seed.lender,
    language: seed.language,
    email: seed.email || `${seed.customer.toLowerCase().replace(/[^a-z]+/g, ".").replace(/^\.|\.$/g, "")}@${profile.domain}`,
    phone: seed.phone || profile.phone(seed.id),
    address: `${12 + index} ${seed.location}, ${seed.emirate}, ${profile.country}`,
    tenure: `${[24, 36, 48, 60][index % 4]} months`,
    agreement: ["14 Jan 2024", "2 Jun 2023", "19 Sep 2025", "8 Feb 2024"][index % 4],
    seat: profile.seat(seed.branch, seed.emirate),
    governing: profile.governing,
    pathway: "Arbitration",
    claimant: seed.lender,
    deliveryDate: atLeast(seed.milestone, "hearing_1") ? "24 Nov 2026" : "—",
    locked: seed.milestone === "award",
    skipped: [
      ...(atLeast(seed.milestone, "hearing_1") && !stepTaken(seed.milestone, "notice_2") ? (["notice_2"] as const) : []),
      ...(atLeast(seed.milestone, "hearing_1") && !stepTaken(seed.milestone, "notice_3") ? (["notice_3"] as const) : []),
      ...(seed.milestone === "award" ? (["hearing_2", "hearing_3"] as const) : []),
    ],
    notices,
    hearings,
    interim,
    awards,
    charges,
    updated: "18 Nov 2026",
    activity: [
      { when: "18 Nov 2026", text: `File sitting at ${milestoneName.en[seed.milestone]}.` },
      { when: "4 Nov 2026", text: `Opened on batch ${seed.batch} for ${seed.lender}.` },
    ],
  };
}

export function seedCases(dataset: DatasetKey = "uae"): CaseFile[] {
  const profile = dataset === "in" ? INDIA_PROFILE : UAE_PROFILE;
  const seeds = dataset === "in" ? INDIA_SEEDS : SEEDS;
  return seeds.map((seed, index) => build(seed, index, profile));
}

const MORE_UAE: Pick<Seed, "customer" | "location" | "emirate">[] = [
  { customer: "Layla Al Nuaimi", location: "Al Barsha", emirate: "Dubai" },
  { customer: "Saeed Al Dhaheri", location: "Madinat Zayed", emirate: "Abu Dhabi" },
  { customer: "Noura Al Ketbi", location: "Al Nahda", emirate: "Sharjah" },
  { customer: "Hamad Al Maktoum", location: "Jumeirah Village", emirate: "Dubai" },
  { customer: "Fatima Al Zaabi", location: "Khalifa City", emirate: "Abu Dhabi" },
  { customer: "Reem Al Hammadi", location: "Al Majaz", emirate: "Sharjah" },
  { customer: "Aisha Al Shamsi", location: "Ajman Corniche", emirate: "Ajman" },
  { customer: "Zayed Al Suwaidi", location: "Al Ain", emirate: "Abu Dhabi" },
];

const MORE_INDIA: Pick<Seed, "customer" | "location" | "emirate">[] = [
  { customer: "Neha Kapoor", location: "Koregaon Park", emirate: "Maharashtra" },
  { customer: "Arvind Menon", location: "T Nagar", emirate: "Tamil Nadu" },
  { customer: "Sana Sheikh", location: "Banjara Hills", emirate: "Telangana" },
  { customer: "Dev Patel", location: "Navrangpura", emirate: "Gujarat" },
  { customer: "Ishita Bose", location: "Salt Lake", emirate: "West Bengal" },
  { customer: "Kabir Joshi", location: "C Scheme", emirate: "Rajasthan" },
  { customer: "Meher Ali", location: "Gomti Nagar", emirate: "Uttar Pradesh" },
  { customer: "Tara Nambiar", location: "Panampilly Nagar", emirate: "Kerala" },
];

function shellMilestone(index: number, total: number): MilestoneCode {
  if (total <= 1) return "commencement";
  const at = Math.round((index / (total - 1)) * (MILESTONES.length - 1));
  return MILESTONES[Math.min(MILESTONES.length - 1, Math.max(0, at))];
}

/** At least 20 files, spread evenly across the selected bank's stages. */
export function casesForStages(dataset: DatasetKey, stageIds: string[], count = 24, batch = "B-2026-020"): CaseFile[] {
  const profile = dataset === "in" ? INDIA_PROFILE : UAE_PROFILE;
  const base = dataset === "in" ? INDIA_SEEDS : SEEDS;
  const more = (dataset === "in" ? MORE_INDIA : MORE_UAE).map((item, index) => {
    const seed = base[index % base.length];
    return { ...seed, ...item, id: String(3300 + index), loan: String(63000000 + index) };
  });
  const pool = [...base, ...more];
  const stages = stageIds.length ? stageIds : ["commencement"];
  const total = Math.max(count, 20);
  return Array.from({ length: total }, (_, index) => {
    const seed = pool[index % pool.length];
    const stageId = stages[index % stages.length];
    const milestone = (MILESTONES as readonly string[]).includes(stageId) ? (stageId as MilestoneCode) : shellMilestone(index % stages.length, stages.length);
    const id = String(3400 + index);
    const file = build(
      { ...seed, id, milestone, loan: String(64000000 + index), batch, arbitrator: milestone === "commencement" || milestone.startsWith("notice") ? "" : seed.arbitrator },
      index,
      profile,
    );
    return { ...file, stageId };
  });
}

export function flowFor(dataset: DatasetKey = "uae"): StageConfig[] {
  const fees = dataset === "in" ? INDIA_FEES : FEES;
  return MILESTONES.map((code) => ({
    code,
    name: milestoneName.en[code],
    fee: fees[code],
    slaDays: code === "commencement" ? 2 : code.startsWith("notice") ? 7 : code.startsWith("hearing") ? 14 : 5,
    billOnExit: BILL_ON_EXIT.includes(code),
    postalBilling: POSTAL_BILLING.includes(code),
    assignManager: code === "notice_1",
    assignArbitrator: code === "hearing_1",
    locks: code === "award",
    template: code.startsWith("notice") ? "tpl-notice" : code.startsWith("hearing") ? "tpl-hearing" : code === "award" ? "tpl-award" : "",
  }));
}

export function geoLabel(dataset: DatasetKey, locale: "en" | "ar") {
  if (dataset === "in") return locale === "ar" ? "الولاية" : "State";
  return locale === "ar" ? "الإمارة" : "Emirate";
}

export const cases = seedCases();


function reveal(pod: PodState, billing: boolean): PodState {
  if (pod !== "na") return pod;
  return billing ? "pending" : "done";
}

export type StageConfig = {
  code: MilestoneCode;
  name: string;
  fee: number;
  slaDays: number;
  billOnExit: boolean;
  postalBilling: boolean;
  assignManager: boolean;
  assignArbitrator: boolean;
  locks: boolean;
  template: string;
};

export const DEFAULT_FLOW: StageConfig[] = flowFor("uae");

export type Staff = { managers: string[]; arbitrators: string[] };

const DEFAULT_STAFF: Staff = {
  managers: ["Hessa Al Mazrouei", "Omar Al Suwaidi", "Maryam Al Ketbi"],
  arbitrators: ["Layla Al Hashimi", "Samir Haddad", "Noura Al Shamsi"],
};

function stage(flow: StageConfig[], code: MilestoneCode) {
  return flow.find((item) => item.code === code) ?? DEFAULT_FLOW.find((item) => item.code === code)!;
}

function pick(list: string[], id: string) {
  return list.length ? list[Number(id) % list.length] : "";
}

const HEARING_CODES = ["hearing_1", "hearing_2", "hearing_3"] as const;

/** Put an arbitrator on the file and hold their next free sittings. */
export function seatArbitrator(file: CaseFile, name: string, slots: Date[], source: Appointment, note?: string): CaseFile {
  const first = slots[0] ? formatWhen(slots[0]) : "";
  const text =
    note ??
    (source === "claimant"
      ? `Claimant appointed ${name} from the notice. Hearing 1 is listed for ${first}.`
      : `No reply on the notice. The institution appointed ${name}. Hearing 1 is listed for ${first}.`);
  return {
    ...file,
    arbitrator: name,
    appointment: source,
    deliveryDate: first ? first.replace(/, \d{2}:\d{2}$/, "") : file.deliveryDate,
    hearings: file.hearings.map((line) => {
      const index = HEARING_CODES.indexOf(line.code);
      if (index < 0 || line.outcome === "Heard" || !slots[index]) return line;
      return { ...line, when: formatWhen(slots[index]), booked: true, mode: line.mode || "Video" };
    }),
    updated: "Just now",
    activity: [{ when: "Just now", at: new Date().toISOString(), text }, ...file.activity],
  };
}

export function advanceCase(
  file: CaseFile,
  flow: StageConfig[] = DEFAULT_FLOW,
  staff: Staff = DEFAULT_STAFF,
  context?: { cases: CaseFile[]; dataset: DatasetKey },
): CaseFile | null {
  const index = MILESTONES.indexOf(file.milestone);
  if (file.locked || index < 0 || index >= MILESTONES.length - 1) return null;
  const leaving = file.milestone;
  const next = MILESTONES[index + 1];
  const from = stage(flow, leaving);
  const to = stage(flow, next);
  let seated: CaseFile | null = null;
  if (to.assignArbitrator && !file.arbitrator && context) {
    const choice = earliestArbitrator(context.cases, staff.arbitrators, context.dataset, file.id);
    if (choice) seated = seatArbitrator(file, choice.name, choice.slots, "institution");
  }
  const base = seated ?? file;
  const charges = [...base.charges];
  if (from.billOnExit && from.fee > 0 && !charges.some((charge) => charge.milestone === leaving && charge.label.endsWith("fee"))) {
    charges.push({
      milestone: leaving,
      label: `${from.name} fee`,
      amount: from.fee,
      status: "unbilled",
    });
  }
  return {
    ...base,
    milestone: next,
    locked: to.locks,
    caseManager: to.assignManager && !base.caseManager ? pick(staff.managers, file.id) : base.caseManager,
    arbitrator: to.assignArbitrator && !base.arbitrator ? pick(staff.arbitrators, file.id) : base.arbitrator,
    notices: base.notices.map((line) =>
      line.code === next
        ? {
            ...line,
            pod: reveal(line.pod, to.postalBilling),
            sent: line.sent || "Just now",
            sentBy: line.sentBy || "Registry",
            subject: line.subject || `${milestoneName.en[next]} · Facility ${file.loanNumber}`,
          }
        : line,
    ),
    hearings: base.hearings.map((line) => {
      if (line.code === next) {
        return { ...line, pod: reveal(line.pod, to.postalBilling), outcome: "Listed" };
      }
      if (line.outcome === "Listed" && MILESTONES.indexOf(line.code) < MILESTONES.indexOf(next)) {
        return { ...line, outcome: "Heard" };
      }
      return line;
    }),
    interim: base.interim.map((line) =>
      next === "hearing_2" && line.pod === "na" ? { ...line, pod: "done", date: "Just now" } : line,
    ),
    awards: base.awards.map((line) =>
      next === "award" ? { ...line, pod: reveal("na", to.postalBilling), date: "Just now" } : line,
    ),
    charges,
    updated: "Just now",
    activity: [
      {
        when: "Just now",
        at: new Date().toISOString(),
        text: `Moved from ${from.name} to ${to.name}.${to.assignManager && !base.caseManager ? " Case manager assigned." : ""}${to.assignArbitrator && !file.arbitrator && !seated ? " Arbitrator appointed." : ""}`,
      },
      ...base.activity,
    ],
  };
}

/** Write an interim order or the final award onto the file without moving the stage. */
export function recordRuling(file: CaseFile, kind: "interim" | "award", body: string): CaseFile {
  const clean = body.trim();
  if (!clean) return file;
  const date = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const note = { when: "Just now", at: new Date().toISOString(), text: "" };
  if (kind === "award") {
    const current = file.awards[0] ?? { title: "Final award", date: "", pod: "na" as const };
    note.text = "Final award recorded from the hearing.";
    return {
      ...file,
      awards: [{ ...current, date: current.date || date, pod: current.pod === "na" ? ("pending" as const) : current.pod, body: clean }, ...file.awards.slice(1)],
      activity: [note, ...file.activity],
      updated: "Just now",
    };
  }
  const today = file.interim.findIndex((line) => line.date === date && line.pod !== "na");
  let interim = file.interim;
  let title = "Interim order 1";
  if (today >= 0) {
    title = interim[today].title;
    interim = interim.map((line, index) => (index === today ? { ...line, body: clean } : line));
  } else {
    const blank = interim.findIndex((line) => line.pod === "na");
    if (blank >= 0) {
      title = interim[blank].title;
      interim = interim.map((line, index) => (index === blank ? { ...line, date, pod: "pending" as const, body: clean } : line));
    } else {
      title = `Interim order ${interim.length + 1}`;
      interim = [...interim, { title, date, pod: "pending" as const, body: clean }];
    }
  }
  note.text = `${title} recorded from the hearing.`;
  return { ...file, interim, activity: [note, ...file.activity], updated: "Just now" };
}

/** Close the case with an award from the current hearing. Later sittings are not opened. */
export function awardFromHearing(file: CaseFile, flow: StageConfig[] = DEFAULT_FLOW): CaseFile | null {
  if (file.locked || !file.milestone.startsWith("hearing")) return null;
  const from = stage(flow, file.milestone);
  const skipped = MILESTONES.slice(MILESTONES.indexOf(file.milestone) + 1, MILESTONES.indexOf("award"));
  const unused = skipped.map((code) => milestoneName.en[code]);
  return {
    ...file,
    milestone: "award",
    locked: true,
    skipped: [...new Set([...(file.skipped ?? []), ...skipped])],
    hearings: file.hearings.map((line) => (line.code === file.milestone && line.outcome !== "Heard" ? { ...line, outcome: "Heard" as const } : line)),
    awards: file.awards.map((line, index) => (index === 0 ? { ...line, pod: line.pod === "na" ? ("pending" as const) : line.pod, date: line.date || "Just now" } : line)),
    updated: "Just now",
    activity: [
      {
        when: "Just now",
        at: new Date().toISOString(),
        text: `Award passed at ${from.name}.${unused.length ? ` ${unused.join(" and ")} not required.` : ""}`,
      },
      ...file.activity,
    ],
  };
}

/** Move the file to Hearing 1 and leave the notices in between unissued. */
export function skipToHearing(file: CaseFile, flow: StageConfig[] = DEFAULT_FLOW): CaseFile {
  const here = MILESTONES.indexOf(file.milestone);
  const target = MILESTONES.indexOf("hearing_1");
  if (here < 0 || here >= target) {
    return {
      ...file,
      hearings: file.hearings.map((line) => (line.code === "hearing_1" && line.outcome !== "Heard" ? { ...line, outcome: "Listed" } : line)),
    };
  }
  const skipped = MILESTONES.slice(here + 1, target);
  const from = stage(flow, file.milestone);
  const to = stage(flow, "hearing_1");
  const passed = skipped.map((code) => milestoneName.en[code]);
  return {
    ...file,
    milestone: "hearing_1",
    skipped,
    hearings: file.hearings.map((line) =>
      line.code === "hearing_1" ? { ...line, outcome: line.outcome === "Heard" ? "Heard" : "Listed", pod: reveal(line.pod, to.postalBilling) } : line,
    ),
    updated: "Just now",
    activity: [
      {
        when: "Just now",
        at: new Date().toISOString(),
        text: `Moved from ${from.name} to ${to.name}.${passed.length ? ` ${passed.join(" and ")} not issued.` : ""}`,
      },
      ...file.activity,
    ],
  };
}

/** Step a case back one stage and drop the records created for the stage it leaves. */
export function rewindCase(file: CaseFile): CaseFile | null {
  const index = MILESTONES.indexOf(file.milestone);
  if (index <= 0) return null;
  const skipped = new Set(file.skipped ?? []);
  let target = index - 1;
  while (target > 0 && skipped.has(MILESTONES[target])) target -= 1;
  const current = file.milestone;
  const previous = MILESTONES[target];
  const beforeHearing = MILESTONES.indexOf(previous) < MILESTONES.indexOf("hearing_1");
  const releaseArbitrator = previous === "notice_1" || previous === "commencement";
  const cleared = new Set(MILESTONES.slice(target + 1, index + 1));
  return {
    ...file,
    milestone: previous,
    locked: false,
    arbitrator: releaseArbitrator ? "" : file.arbitrator,
    appointment: releaseArbitrator ? "" : file.appointment,
    skipped: beforeHearing ? [] : file.skipped,
    deliveryDate: beforeHearing ? "—" : file.deliveryDate,
    notices: file.notices.map((line) => (cleared.has(line.code) ? { ...line, sent: "", sentBy: "", subject: "", pod: "na" } : line)),
    hearings: file.hearings.map((line) => {
      if (releaseArbitrator) return { ...line, outcome: "", pod: "na" as const, booked: false, when: "" };
      if (cleared.has(line.code)) return { ...line, outcome: "", pod: "na" as const, booked: false };
      if (line.code === previous && line.outcome === "Heard") return { ...line, outcome: "Listed" };
      return line;
    }),
    interim: current === "hearing_2" ? file.interim.map((line) => ({ ...line, date: "", pod: "na" as const })) : file.interim,
    awards: current === "award" ? file.awards.map((line) => ({ ...line, date: "", pod: "na" as const })) : file.awards,
    charges: file.charges.filter((charge) => !cleared.has(charge.milestone) && !(charge.milestone === previous && charge.label.endsWith("fee"))),
    updated: "Just now",
    activity: [
      {
        when: "Just now",
        at: new Date().toISOString(),
        text: `Moved back from ${milestoneName.en[current]} to ${milestoneName.en[previous]}. Records for ${milestoneName.en[current]} were cleared.${releaseArbitrator && file.arbitrator ? " Arbitrator removed so a new one can be chosen." : ""}`,
      },
      ...file.activity,
    ],
  };
}

function addPostalCharge(charges: Charge[], config: StageConfig): Charge[] {
  if (charges.some((charge) => charge.milestone === config.code && charge.label.endsWith("postage"))) return charges;
  if (config.fee <= 0) return charges;
  return [
    ...charges,
    {
      milestone: config.code,
      label: `${config.name} postage`,
      amount: config.fee,
      status: "unbilled" as const,
    },
  ];
}

export type PodApplyResult = {
  cases: CaseFile[];
  updated: number;
  lines: number;
  skipped: { no: string; reason: string }[];
};

function readPod(file: CaseFile, kind: "notice" | "hearing" | "award", code: string) {
  if (kind === "notice") {
    const line = file.notices.find((item) => item.code === code);
    return line ? { pod: line.pod, slip: line.slip ?? "" } : null;
  }
  if (kind === "hearing") {
    const line = file.hearings.find((item) => item.code === code);
    return line ? { pod: line.pod, slip: line.slip ?? "" } : null;
  }
  const line = file.awards[0];
  return line ? { pod: line.pod, slip: line.slip ?? "" } : null;
}

/** Apply one courier row to the notice, hearing, or award that owns that document number. */
export function applyDocumentPod(
  cases: CaseFile[],
  rows: { documentNo: string; caseNumber: string; slip: string; status: "delivered" | "returned" | "pending" | "invalid" | "" }[],
  flow: StageConfig[] = DEFAULT_FLOW,
): PodApplyResult {
  const byNo = new Map(documentIndex(cases).list.map((item) => [item.no, item]));
  const drafts = new Map<string, CaseFile>();
  const skipped: { no: string; reason: string }[] = [];
  let lines = 0;
  const current = (id: string) => drafts.get(id) ?? cases.find((file) => file.id === id);

  for (const row of rows) {
    const no = row.documentNo.trim().toUpperCase();
    const ref = byNo.get(no);
    if (!ref) {
      skipped.push({ no: row.documentNo || "—", reason: "Unknown document number" });
      continue;
    }
    const wanted = row.caseNumber.trim();
    if (wanted && wanted.toUpperCase() !== ref.caseNumber.toUpperCase()) {
      skipped.push({ no, reason: `Belongs to ${ref.caseNumber}` });
      continue;
    }
    if (row.status === "invalid") {
      skipped.push({ no, reason: "Status must be delivered, returned, or pending" });
      continue;
    }
    const file = current(ref.caseId);
    const live = file ? readPod(file, ref.kind, ref.code) : null;
    if (!file || !live) {
      skipped.push({ no, reason: "Document is missing" });
      continue;
    }
    if (live.pod === "na") {
      skipped.push({ no, reason: "Not issued yet" });
      continue;
    }
    const slip = row.slip.trim() || live.slip;
    let pod = live.pod;
    let charges = file.charges;
    if (row.status === "delivered") {
      if (pod !== "done") charges = addPostalCharge(charges, stage(flow, ref.milestone));
      pod = "done";
    } else if (row.status === "returned") pod = "returned";
    else if (row.status === "pending") pod = "pending";
    if (pod === live.pod && slip === live.slip) {
      skipped.push({ no, reason: "Already up to date" });
      continue;
    }
    const word = pod === "done" ? "delivered" : pod === "returned" ? "returned" : "awaiting POD";
    const text = `${no} marked ${word}${slip ? `, courier slip ${slip}` : ""}.`;
    const next: CaseFile = {
      ...file,
      charges,
      updated: "Just now",
      activity: [{ when: "Just now", at: new Date().toISOString(), text }, ...file.activity],
    };
    if (ref.kind === "notice") next.notices = file.notices.map((line) => (line.code === ref.code ? { ...line, pod, slip } : line));
    else if (ref.kind === "hearing") next.hearings = file.hearings.map((line) => (line.code === ref.code ? { ...line, pod, slip } : line));
    else next.awards = file.awards.map((line, index) => (index === 0 ? { ...line, pod, slip } : line));
    drafts.set(file.id, next);
    lines += 1;
  }

  return { cases: cases.map((file) => drafts.get(file.id) ?? file), updated: drafts.size, lines, skipped };
}

export function markCasePod(file: CaseFile, flow: StageConfig[] = DEFAULT_FLOW): CaseFile | null {
  let changed = false;
  let charges = file.charges;
  const settle = <T extends { pod: PodState }>(line: T, code: MilestoneCode): T => {
    if (line.pod !== "pending" || !atLeast(file.milestone, code)) return line;
    changed = true;
    charges = addPostalCharge(charges, stage(flow, code));
    return { ...line, pod: "done" };
  };
  const notices = file.notices.map((line) => settle(line, line.code));
  const hearings = file.hearings.map((line) => settle(line, line.code));
  const awards = file.awards.map((line) => settle(line, "award"));
  if (!changed) return null;
  return {
    ...file,
    notices,
    hearings,
    awards,
    charges,
    updated: "Just now",
    activity: [{ when: "Just now", at: new Date().toISOString(), text: "Proof of delivery marked delivered. A postal charge was raised." }, ...file.activity],
  };
}

/** Walk one open file all the way to Award, the way the Odoo flow demo does. */
export function simulateToAward(
  file: CaseFile,
  flow: StageConfig[] = DEFAULT_FLOW,
  staff: Staff = DEFAULT_STAFF,
  context?: { cases: CaseFile[]; dataset: DatasetKey },
): CaseFile {
  let current = file;
  for (let step = 0; step < MILESTONES.length; step += 1) {
    const marked = markCasePod(current, flow);
    if (marked) current = marked;
    const next = advanceCase(current, flow, staff, context);
    if (!next) break;
    current = next;
  }
  const marked = markCasePod(current, flow);
  return marked ?? current;
}

export type ImportRow = {
  loanNumber: string;
  customer: string;
  location?: string;
  emirate?: string;
  branch?: string;
  product?: string;
  financed?: number;
  pos?: number;
  lender?: string;
  language?: string;
  email?: string;
  phone?: string;
};

export function caseFromRow(row: ImportRow, batch: string, serial: number): CaseFile {
  const emirate = row.emirate || "Dubai";
  const pos = row.pos || row.financed || 0;
  return build(
    {
      id: String(1200 + serial),
      customer: row.customer,
      location: row.location || emirate,
      emirate,
      region: emirate === "Dubai" || emirate === "Abu Dhabi" ? emirate : "Northern Emirates",
      branch: row.branch || (emirate === "Abu Dhabi" ? "Abu Dhabi Desk" : emirate === "Dubai" ? "DIFC Desk" : "Sharjah Desk"),
      product: row.product || "Personal finance",
      financed: row.financed || pos,
      pos,
      milestone: "commencement",
      manager: "",
      arbitrator: "",
      lender: row.lender || "Wadi Finance",
      batch,
      loan: row.loanNumber,
      language: row.language || "English",
      email: row.email,
      phone: row.phone,
    },
    serial,
  );
}

export function freshCase(batch: string, serial: number): CaseFile {
  const id = String(1200 + serial);
  return build(
    {
      id,
      customer: serial % 2 === 0 ? "Salem Al Dhaheri" : "Nadia Fakhry",
      location: serial % 2 === 0 ? "Yas Island" : "Al Barsha",
      emirate: serial % 2 === 0 ? "Abu Dhabi" : "Dubai",
      region: serial % 2 === 0 ? "Abu Dhabi" : "Dubai",
      branch: serial % 2 === 0 ? "Abu Dhabi Desk" : "DIFC Desk",
      product: "Personal finance",
      financed: 72000 + serial * 1000,
      pos: 64000 + serial * 800,
      milestone: "commencement",
      manager: "",
      arbitrator: "",
      lender: "Wadi Finance",
      batch,
      loan: String(50030000 + serial),
      language: "English",
    },
    serial,
  );
}

export function reached(file: CaseFile, code: MilestoneCode) {
  return atLeast(file.milestone, code);
}
