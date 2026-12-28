import { SULHE } from "@/lib/site";
import type { CaseFile } from "@/data/registry";

export const SESSION_KEY = SULHE ? "sulhe-user" : "sulh-demo-user";

export const STAFF_ROLES = ["super_admin", "tenant_admin", "admin", "case_manager", "arbitrator"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export const ROLE_SLUGS = { admin: "super_admin", "tenant-admin": "tenant_admin", "case-manager": "case_manager", arbitrator: "arbitrator" } as const;
export type RoleSlug = keyof typeof ROLE_SLUGS;

export type Session = { email: string; name: string; role: StaffRole; userId: string };

export type NavKey =
  | "dashboard"
  | "matters"
  | "hearings"
  | "notices"
  | "awards"
  | "vault"
  | "mail"
  | "chat"
  | "billing"
  | "users"
  | "platforms"
  | "website"
  | "tenants"
  | "workflow"
  | "masters"
  | "settings";

export type Action = "import" | "advance" | "deliver" | "duplicate" | "delete" | "demo" | "upload" | "mail" | "brand";

const DESK: NavKey[] = ["dashboard", "matters", "hearings", "notices", "awards", "vault", "mail", "chat", "billing", "users", "workflow", "masters", "settings"];
const FULL: Action[] = ["import", "advance", "deliver", "duplicate", "delete", "demo", "upload", "mail", "brand"];

/** Sidebar items a role or a user can be shown. */
export const MENU_KEYS: NavKey[] = [
  "dashboard",
  "matters",
  "workflow",
  "hearings",
  "vault",
  "mail",
  "chat",
  "billing",
  "platforms",
  "website",
  "tenants",
  "users",
  "masters",
  "settings",
];

const OTHER_MENUS: Record<string, NavKey[]> = {
  finance: ["dashboard", "matters", "billing", "mail", "settings"],
  lender: ["dashboard", "matters", "mail", "settings"],
  customer: ["dashboard", "matters", "hearings", "mail", "chat", "settings"],
};

export function defaultMenus(role: string): NavKey[] {
  const source = role in ROLE_ACCESS ? ROLE_ACCESS[role as StaffRole].nav : OTHER_MENUS[role] ?? ["dashboard", "settings"];
  return MENU_KEYS.filter((key) => source.includes(key));
}

/** Role map wins over the built-in list. A user list, when present, wins over the role. */
export function menusFor(role: string, saved?: Partial<Record<string, NavKey[]>> | null, override?: NavKey[] | null): NavKey[] {
  const source = override ?? saved?.[role] ?? defaultMenus(role);
  const keys = MENU_KEYS.filter((key) => source.includes(key));
  if ((role === "super_admin" || role === "admin") && !keys.includes("masters")) keys.push("masters");
  // Sulhe is one firm with its own website, so the list of platforms and the sample website editor do not apply
  return SULHE ? keys.filter((key) => key !== "platforms" && key !== "website") : keys;
}

export const ROLE_ACCESS: Record<StaffRole, { nav: NavKey[]; can: Action[] }> = {
  super_admin: { nav: ["platforms", "website", "tenants", ...DESK], can: FULL },
  tenant_admin: { nav: DESK, can: FULL },
  admin: { nav: ["platforms", "website", "tenants", ...DESK], can: FULL },
  case_manager: {
    nav: ["dashboard", "matters", "hearings", "notices", "awards", "vault", "mail", "chat", "settings"],
    can: ["import", "advance", "deliver", "upload", "mail"],
  },
  arbitrator: {
    nav: ["dashboard", "matters", "hearings", "awards", "vault", "mail", "chat", "settings"],
    can: ["upload", "mail"],
  },
};

export const ROLE_LABEL: Record<StaffRole, { en: string; ar: string }> = {
  super_admin: { en: "Super admin", ar: "المسؤول الأعلى" },
  tenant_admin: { en: "Tenant admin", ar: "مسؤول الجهة" },
  admin: { en: "Super admin", ar: "المسؤول الأعلى" },
  case_manager: { en: "Case manager", ar: "مدير القضايا" },
  arbitrator: { en: "Arbitrator", ar: "محكّم" },
};

export function isStaffRole(value: unknown): value is StaffRole {
  return typeof value === "string" && (STAFF_ROLES as readonly string[]).includes(value);
}

export function parseSession(raw: string | null): Session | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<Session>;
    if (value && typeof value.email === "string" && isStaffRole(value.role)) {
      return { email: value.email, name: value.name || value.email, role: value.role, userId: value.userId || "" };
    }
  } catch {
    if (raw.includes("@")) return { email: raw, name: raw, role: "admin", userId: "" };
  }
  return null;
}

type Scope = { name: string; emirates: string[] };

/** Case managers see files they own plus unassigned files in their emirates; arbitrators see only files on their panel. */
export function canSeeCase(session: Session, scope: Scope | undefined, file: CaseFile) {
  if (session.role === "admin" || session.role === "super_admin" || session.role === "tenant_admin") return true;
  const name = scope?.name ?? session.name;
  if (session.role === "arbitrator") return file.arbitrator === name;
  if (file.caseManager === name) return true;
  return !file.caseManager && Boolean(scope?.emirates.includes(file.emirate));
}

export function canAdvance(session: Session, file: CaseFile) {
  if (file.locked) return false;
  if (ROLE_ACCESS[session.role].can.includes("advance")) return true;
  return session.role === "arbitrator" && file.milestone.startsWith("hearing");
}
