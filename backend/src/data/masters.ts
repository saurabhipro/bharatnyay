import { SULHE } from "@/lib/site";
import type { NavKey } from "@/lib/session";

export type RoleCode = "admin" | "case_manager" | "arbitrator" | "finance" | "lender" | "customer";

/** Sign-in roles. Super admin and tenant admin are not workflow lanes. */
export type DeskRole = RoleCode | "super_admin" | "tenant_admin";

export const CAPABILITIES = [
  "View all cases",
  "Import batches",
  "Move stages",
  "Confirm delivery",
  "Conduct hearings",
  "Issue awards",
  "Raise invoices",
  "Edit masters",
  "Manage users",
  "Own cases only",
] as const;

export type Capability = (typeof CAPABILITIES)[number];

export const ROLES: { code: DeskRole; name: string; summary: string; can: Capability[] }[] = [
  {
    code: "super_admin",
    name: "Super admin",
    summary: "Creates a tenant for each bank and hands it default settings and a tenant admin.",
    can: ["View all cases", "Import batches", "Move stages", "Confirm delivery", "Raise invoices", "Edit masters", "Manage users"],
  },
  {
    code: "tenant_admin",
    name: "Tenant admin",
    summary: "Runs one bank: its users, settings, and cases.",
    can: ["View all cases", "Import batches", "Move stages", "Confirm delivery", "Raise invoices", "Edit masters", "Manage users"],
  },
  {
    code: "admin",
    name: "Administrator",
    summary: "Runs the registry, settings, and staff.",
    can: ["View all cases", "Import batches", "Move stages", "Confirm delivery", "Raise invoices", "Edit masters", "Manage users"],
  },
  {
    code: "case_manager",
    name: "Case manager",
    summary: "Works files inside an assigned emirate or branch scope.",
    can: ["Import batches", "Move stages", "Confirm delivery"],
  },
  {
    code: "arbitrator",
    name: "Arbitrator",
    summary: "Panel member who hears matters and signs awards.",
    can: ["Conduct hearings", "Issue awards", "Own cases only"],
  },
  {
    code: "finance",
    name: "Finance",
    summary: "Turns unbilled charges into invoices and records payment.",
    can: ["View all cases", "Raise invoices"],
  },
  {
    code: "lender",
    name: SULHE ? "Client user" : "Lender user",
    summary: "Claimant institution that sees only its own portfolio.",
    can: ["Import batches", "Own cases only"],
  },
  {
    code: "customer",
    name: "Customer",
    summary: "Respondent who views notices, joins hearings, and reads the award.",
    can: ["Own cases only"],
  },
];

export type User = {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: DeskRole;
  active: boolean;
  emirates: string[];
  branches: string[];
  lender: string;
  notes: string;
  /** Empty for a platform super admin. Everyone else belongs to one tenant. */
  tenantId?: string;
  /** When set, these menus replace the role default for this person. */
  menus?: NavKey[];
};

const UAE_USERS: User[] = [
  { id: "u1", name: "Registry Admin", email: "admin@sulh.example", phone: "+971 4 000 1000", role: "super_admin", active: true, emirates: [], branches: [], lender: "", notes: "", tenantId: "" },
  { id: "u2", name: "Hessa Al Mazrouei", email: "hessa@sulh.example", phone: "+971 50 100 2001", role: "case_manager", active: true, emirates: ["Dubai"], branches: ["DIFC Desk"], lender: "", notes: "" },
  { id: "u3", name: "Omar Al Suwaidi", email: "omar@sulh.example", phone: "+971 50 100 2002", role: "case_manager", active: true, emirates: ["Abu Dhabi"], branches: ["Abu Dhabi Desk"], lender: "", notes: "" },
  { id: "u4", name: "Maryam Al Ketbi", email: "maryam@sulh.example", phone: "+971 50 100 2003", role: "case_manager", active: true, emirates: ["Sharjah", "Ajman", "Ras Al Khaimah"], branches: ["Sharjah Desk"], lender: "", notes: "" },
  { id: "u5", name: "Layla Al Hashimi", email: "layla@panel.example", phone: "+971 50 200 3001", role: "arbitrator", active: true, emirates: [], branches: [], lender: "", notes: "Commercial and consumer finance" },
  { id: "u6", name: "Samir Haddad", email: "samir@panel.example", phone: "+971 50 200 3002", role: "arbitrator", active: true, emirates: [], branches: [], lender: "", notes: "Real estate and construction" },
  { id: "u7", name: "Noura Al Shamsi", email: "noura@panel.example", phone: "+971 50 200 3003", role: "arbitrator", active: true, emirates: [], branches: [], lender: "", notes: "Arabic-language hearings" },
  { id: "u8", name: "Accounts Desk", email: "finance@sulh.example", phone: "+971 4 000 1010", role: "finance", active: true, emirates: [], branches: [], lender: "", notes: "" },
  { id: "u9", name: "Wadi Finance Ops", email: "ops@wadi.example", phone: "+971 4 300 4000", role: "lender", active: true, emirates: [], branches: [], lender: "Wadi Finance", notes: "" },
  { id: "u10", name: "Noor Al Falasi", email: "noor.al.falasi@example.ae", phone: "+971 50 104 2482", role: "customer", active: true, emirates: ["Dubai"], branches: [], lender: "", notes: "Respondent on SLH/2026/1042" },
];

const INDIA_USERS: User[] = [
  { id: "u1", name: "Registry Admin", email: "admin@sulh.example", phone: "+91 22 0000 1000", role: "super_admin", active: true, emirates: [], branches: [], lender: "", notes: "", tenantId: "" },
  { id: "u2", name: "Meera Kulkarni", email: "meera@sulh.example", phone: "+91 98 1000 2001", role: "case_manager", active: true, emirates: ["Maharashtra"], branches: ["Mumbai Desk"], lender: "", notes: "" },
  { id: "u3", name: "Vikram Shah", email: "vikram@sulh.example", phone: "+91 98 1000 2002", role: "case_manager", active: true, emirates: ["Delhi"], branches: ["Delhi Desk"], lender: "", notes: "" },
  { id: "u4", name: "Kavya Reddy", email: "kavya@sulh.example", phone: "+91 98 1000 2003", role: "case_manager", active: true, emirates: ["Karnataka", "Tamil Nadu"], branches: ["Bengaluru Desk"], lender: "", notes: "" },
  { id: "u5", name: "Arjun Deshmukh", email: "arjun@panel.example", phone: "+91 98 2000 3001", role: "arbitrator", active: true, emirates: [], branches: [], lender: "", notes: "Commercial and consumer finance" },
  { id: "u6", name: "Neel Kapoor", email: "neel@panel.example", phone: "+91 98 2000 3002", role: "arbitrator", active: true, emirates: [], branches: [], lender: "", notes: "Real estate and construction" },
  { id: "u7", name: "Isha Banerjee", email: "isha@panel.example", phone: "+91 98 2000 3003", role: "arbitrator", active: true, emirates: [], branches: [], lender: "", notes: "Hindi-language hearings" },
  { id: "u8", name: "Accounts Desk", email: "finance@sulh.example", phone: "+91 22 0000 1010", role: "finance", active: true, emirates: [], branches: [], lender: "", notes: "" },
  { id: "u9", name: "Narmada Finance Ops", email: "ops@narmada.example", phone: "+91 22 3000 4000", role: "lender", active: true, emirates: [], branches: [], lender: "Narmada Finance", notes: "" },
  { id: "u10", name: "Ananya Iyer", email: "ananya.iyer@example.in", phone: "+91 98 1042 4821", role: "customer", active: true, emirates: ["Maharashtra"], branches: [], lender: "", notes: "Respondent on SLH/2026/1042" },
];

export function usersFor(dataset: "uae" | "in" = "uae") {
  return dataset === "in" ? INDIA_USERS : UAE_USERS;
}

export const SEED_USERS: User[] = UAE_USERS;

export type MasterKey =
  | "regions"
  | "emirates"
  | "locations"
  | "branches"
  | "lenders"
  | "products"
  | "productClasses"
  | "writeoffs"
  | "lawFirms";

export type MasterRow = { id: string; name: string; code: string; parent: string; active: boolean };

export const MASTER_META: Record<MasterKey, { label: string; group: string; parent?: MasterKey; parentLabel?: string; codeLabel: string }> = {
  regions: { label: "Regions", group: "Geography", codeLabel: "Code" },
  emirates: { label: "Emirates", group: "Geography", parent: "regions", parentLabel: "Region", codeLabel: "ISO code" },
  locations: { label: "Locations", group: "Geography", parent: "emirates", parentLabel: "Emirate", codeLabel: "Code" },
  branches: { label: "Branches", group: "Geography", parent: "emirates", parentLabel: "Emirate", codeLabel: "Code" },
  lenders: { label: SULHE ? "Clients" : "Lenders", group: "Commercial", codeLabel: "Licence no." },
  products: { label: "Products", group: "Commercial", parent: "productClasses", parentLabel: "Class", codeLabel: "Code" },
  productClasses: { label: "Product classes", group: "Commercial", codeLabel: "Code" },
  writeoffs: { label: "Write-offs", group: "Commercial", codeLabel: "Code" },
  lawFirms: { label: "Law firms", group: "Commercial", parent: "emirates", parentLabel: "Emirate", codeLabel: "Registration" },
};

let rowId = 0;
function rows(list: [string, string, string?][]): MasterRow[] {
  return list.map(([name, code, parent]) => ({ id: `m${(rowId += 1)}`, name, code, parent: parent ?? "", active: true }));
}

export const SEED_MASTERS: Record<MasterKey, MasterRow[]> = {
  regions: rows([
    ["Dubai", "DXB"],
    ["Abu Dhabi", "AUH"],
    ["Northern Emirates", "NE"],
  ]),
  emirates: rows([
    ["Dubai", "AE-DU", "Dubai"],
    ["Abu Dhabi", "AE-AZ", "Abu Dhabi"],
    ["Sharjah", "AE-SH", "Northern Emirates"],
    ["Ajman", "AE-AJ", "Northern Emirates"],
    ["Ras Al Khaimah", "AE-RK", "Northern Emirates"],
    ["Fujairah", "AE-FU", "Northern Emirates"],
    ["Umm Al Quwain", "AE-UQ", "Northern Emirates"],
  ]),
  locations: rows([
    ["Dubai Marina", "DMR", "Dubai"],
    ["Business Bay", "BBY", "Dubai"],
    ["Deira", "DEI", "Dubai"],
    ["Al Zahiyah", "ZAH", "Abu Dhabi"],
    ["Mussafah", "MUS", "Abu Dhabi"],
    ["Al Ain", "AAN", "Abu Dhabi"],
    ["Al Majaz", "MAJ", "Sharjah"],
    ["Ajman Corniche", "AJC", "Ajman"],
  ]),
  branches: rows([
    ["DIFC Desk", "BR-DXB", "Dubai"],
    ["Abu Dhabi Desk", "BR-AUH", "Abu Dhabi"],
    ["Sharjah Desk", "BR-SHJ", "Sharjah"],
  ]),
  lenders: rows([
    ["Wadi Finance", "LIC-1001"],
    ["Sahel Credit", "LIC-1002"],
    ["Noor Consumer", "LIC-1003"],
  ]),
  products: rows([
    ["Personal finance", "PF", "Retail"],
    ["Auto finance", "AF", "Retail"],
    ["Home finance", "HF", "Secured"],
    ["SME facility", "SME", "Business"],
  ]),
  productClasses: rows([
    ["Retail", "RTL"],
    ["Secured", "SEC"],
    ["Business", "BUS"],
  ]),
  writeoffs: rows([
    ["Not written off", "WO-0"],
    ["Partially written off", "WO-P"],
    ["Fully written off", "WO-F"],
  ]),
  lawFirms: rows([
    ["Bayt & Co.", "LF-201", "Dubai"],
    ["Qasr Chambers", "LF-202", "Abu Dhabi"],
  ]),
};

function fixed(prefix: string, list: [string, string, string?][]): MasterRow[] {
  return list.map(([name, code, parent], index) => ({ id: `${prefix}${index}`, name, code, parent: parent ?? "", active: true }));
}

export function mastersFor(dataset: "uae" | "in" = "uae"): Record<MasterKey, MasterRow[]> {
  if (dataset === "uae") return SEED_MASTERS;
  return {
    regions: fixed("ir", [
      ["West", "W"],
      ["North", "N"],
      ["South", "S"],
    ]),
    emirates: fixed("ie", [
      ["Maharashtra", "IN-MH", "West"],
      ["Gujarat", "IN-GJ", "West"],
      ["Delhi", "IN-DL", "North"],
      ["Rajasthan", "IN-RJ", "North"],
      ["Karnataka", "IN-KA", "South"],
      ["Tamil Nadu", "IN-TN", "South"],
      ["Telangana", "IN-TG", "South"],
    ]),
    locations: fixed("il", [
      ["Bandra West", "BDW", "Maharashtra"],
      ["Andheri", "AND", "Maharashtra"],
      ["Dadar", "DAD", "Maharashtra"],
      ["Powai", "POW", "Maharashtra"],
      ["Connaught Place", "CNP", "Delhi"],
      ["Karol Bagh", "KBG", "Delhi"],
      ["Koramangala", "KOR", "Karnataka"],
      ["Indiranagar", "IND", "Karnataka"],
      ["T Nagar", "TNG", "Tamil Nadu"],
      ["Navrangpura", "NAV", "Gujarat"],
      ["C Scheme", "CSC", "Rajasthan"],
    ]),
    branches: fixed("ib", [
      ["Mumbai Desk", "BR-BOM", "Maharashtra"],
      ["Delhi Desk", "BR-DEL", "Delhi"],
      ["Bengaluru Desk", "BR-BLR", "Karnataka"],
    ]),
    lenders: fixed("id", [
      ["Narmada Finance", "LIC-2001"],
      ["Deccan Credit", "LIC-2002"],
      ["Kaveri Consumer", "LIC-2003"],
    ]),
    products: SEED_MASTERS.products.map((row) => ({ ...row })),
    productClasses: SEED_MASTERS.productClasses.map((row) => ({ ...row })),
    writeoffs: SEED_MASTERS.writeoffs.map((row) => ({ ...row })),
    lawFirms: fixed("if", [
      ["Mehra & Associates", "LF-301", "Maharashtra"],
      ["Coastal Chambers", "LF-302", "Delhi"],
    ]),
  };
}

export type TemplateKind = "notice" | "hearing" | "interim" | "award" | "invoice";
export type Channel = "Email" | "SMS" | "WhatsApp" | "Registered post";

export type Template = {
  id: string;
  name: string;
  kind: TemplateKind;
  channels: Channel[];
  active: boolean;
  subject: string;
  body: string;
};

export const PLACEHOLDERS = [
  "customer_name",
  "case_number",
  "loan_number",
  "lender",
  "financed_amount",
  "current_pos",
  "claim_amount",
  "stage",
  "hearing_date",
  "hearing_mode",
  "arbitrator",
  "case_manager",
  "seat",
  "emirate",
  "today",
] as const;

export const SEED_TEMPLATES: Template[] = [
  {
    id: "tpl-notice",
    name: "Notice of arbitration",
    kind: "notice",
    channels: ["Email", "Registered post"],
    active: true,
    subject: SULHE ? "{stage} | {case_number}" : "{stage} | Facility {loan_number}",
    body: `Dear {customer_name},

This is {stage} in case {case_number} concerning ${SULHE ? "your contract (reference {loan_number})" : "facility {loan_number}"} with {lender}.

The outstanding balance ${SULHE ? "under the contract" : "on the facility"} is {current_pos}. The claim lodged is {claim_amount}.

The agreement between you and {lender} refers disputes to arbitration seated in {seat} under Federal Law No. 6 of 2018 on Arbitration. You may reply, settle, or propose mediation within the period stated by the registry.

Your case manager is {case_manager}.

Regards,
${SULHE ? "Sulhe" : "Ṣulḥ"} Registry`,
  },
  {
    id: "tpl-hearing",
    name: "Hearing notice",
    kind: "hearing",
    channels: ["Email", "SMS", "Registered post"],
    active: true,
    subject: "{stage} listed | Case {case_number}",
    body: `Dear {customer_name},

{stage} in case {case_number} is listed for {hearing_date} ({hearing_mode}) before {arbitrator}.

Please join on time with any documents you rely on. If you cannot attend, write to the registry before the hearing with your reasons.

Regards,
${SULHE ? "Sulhe" : "Ṣulḥ"} Registry`,
  },
  {
    id: "tpl-interim",
    name: "Interim order",
    kind: "interim",
    channels: ["Email", "Registered post"],
    active: true,
    subject: "Interim order | Case {case_number}",
    body: `In case {case_number} between {lender} and {customer_name}, the tribunal of {arbitrator} directs as follows:

1. The parties shall file any further documents within 7 days.
2. The matter is adjourned to the next listed hearing.

Seat of arbitration: {seat}.`,
  },
  {
    id: "tpl-award",
    name: "Final award",
    kind: "award",
    channels: ["Email", "Registered post"],
    active: true,
    subject: "Final award | Case {case_number}",
    body: `FINAL AWARD

Claimant: {lender}
Respondent: {customer_name}
${SULHE ? "Reference" : "Facility"}: {loan_number}

Having heard the parties, the tribunal of {arbitrator} awards the claimant the sum of {claim_amount}, against an outstanding balance of {current_pos}, together with the costs of the arbitration.

Seat of arbitration: {seat}. Made under Federal Law No. 6 of 2018 on Arbitration.

Dated {today}.`,
  },
  {
    id: "tpl-invoice",
    name: "Registry invoice",
    kind: "invoice",
    channels: ["Email"],
    active: true,
    subject: "Invoice | Case {case_number}",
    body: `Charges raised by the ${SULHE ? "Sulhe" : "Ṣulḥ"} registry on case {case_number} for {lender}.

Payment is due within 30 days of the invoice date.`,
  },
];
