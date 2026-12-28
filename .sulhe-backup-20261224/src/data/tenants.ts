import type { User } from "@/data/masters";
import type { ProcessProfile } from "@/data/processes";
import { seedCases, type CaseFile, type DatasetKey } from "@/data/registry";
import type { Locale } from "@/lib/paths";
import type { CurrencyCode } from "@/lib/currency";
import type { FontChoice, ThemeKey } from "@/lib/themes";

/** Settings copied onto a tenant when it is created, then owned by that tenant. */
export type TenantSettings = {
  theme: ThemeKey;
  logo: string | null;
  orgName: string;
  fonts: FontChoice;
  currency: CurrencyCode;
  dataset: DatasetKey;
  processId: string;
  /** Workspace language this tenant opens in. */
  locale?: Locale;
  /** Menu layout for this tenant. Falls back to the platform menu until set. */
  menu?: "top" | "side";
  collapsed?: boolean;
};

export type Tenant = {
  id: string;
  name: string;
  code: string;
  active: boolean;
  /** Sign-in for the person who runs this bank. */
  adminEmail: string;
  /** BharatNyay or Sulh. Banks never are the platform. */
  platformId?: string;
  settings: TenantSettings;
};

export type TenantPrefs = TenantSettings & {
  menu: "top" | "side";
  collapsed: boolean;
  tenantId: string;
  platformId: string;
};

export function isPlatformRole(role: string | undefined) {
  return role === "admin" || role === "super_admin";
}

/** Empty when a platform admin is looking across every tenant. */
export function activeTenantId(prefsTenantId: string, viewerRole: string | undefined, userTenantId: string | undefined) {
  if (!viewerRole) return "";
  if (isPlatformRole(viewerRole)) return prefsTenantId || "";
  return userTenantId || "";
}

export function settingsFrom(
  prefs: { theme: ThemeKey; fonts: FontChoice; currency: CurrencyCode; dataset: DatasetKey; locale?: Locale; menu?: "top" | "side"; collapsed?: boolean },
  orgName: string,
  processId: string,
  logo: string | null,
): TenantSettings {
  return {
    theme: prefs.theme,
    logo,
    orgName,
    fonts: prefs.fonts,
    currency: prefs.currency,
    dataset: prefs.dataset,
    processId,
    locale: prefs.locale ?? "en",
    menu: prefs.menu ?? "top",
    collapsed: prefs.collapsed ?? false,
  };
}

/** A new bank keeps its own stage ids so it does not share rows with the sheet it was copied from. */
export function cloneProcess(source: ProcessProfile, tenantId: string, bank: string): ProcessProfile {
  const id = `${tenantId}-flow`;
  return {
    ...source,
    id,
    bank,
    builtin: false,
    tenantId,
    logo: undefined,
    summary: `${bank} workflow, copied from the platform default.`,
    steps: source.steps.map((step, index) => ({
      ...step,
      id: step.id.startsWith(`${source.id}-`) ? `${id}-${step.id.slice(source.id.length + 1)}` : `${id}-${index}`,
    })),
  };
}

/** Indian lender sheets belong to BharatNyay. A UAE dataset belongs to Sulh. */
export function platformForTenant(tenant: Tenant) {
  if (tenant.platformId) return tenant.platformId;
  const marker = `${tenant.id} ${tenant.name} ${tenant.code} ${tenant.settings.processId}`.toLowerCase();
  if (/\b(hdb|hdfc|idfc)\b/.test(marker)) return "bharatnyay";
  if (tenant.settings.dataset === "uae") return "sulh";
  return "bharatnyay";
}

function codeOf(name: string, id: string) {
  const code = name.replace(/[^A-Za-z0-9]/g, "").slice(0, 6).toUpperCase();
  return code || id.slice(0, 6).toUpperCase();
}

function tenantAdmin(tenant: Tenant): User {
  const slug = tenant.code.toLowerCase().replace(/[^a-z0-9]/g, "") || tenant.id;
  return {
    id: `u-admin-${tenant.id}`,
    name: `${tenant.name} Admin`,
    email: `${slug}.admin@sulh.example`,
    phone: "",
    role: "tenant_admin",
    active: true,
    emirates: [],
    branches: [],
    lender: "",
    notes: `Tenant admin for ${tenant.name}`,
    tenantId: tenant.id,
  };
}

function matchCase(file: CaseFile, tenants: Tenant[], processes: ProcessProfile[], fallback: string) {
  const lender = file.lender.toLowerCase();
  const claimant = file.claimant.toLowerCase();
  const named = tenants.find((tenant) => tenant.name.toLowerCase() === lender || tenant.name.toLowerCase() === claimant);
  if (named) return named.id;
  const staged = tenants.find((tenant) => file.stageId?.startsWith(`${tenant.id}-`) || (tenant.settings.processId && file.stageId?.startsWith(`${tenant.settings.processId}-`)));
  if (staged) return staged.id;
  const owner = processes.find((process) => process.tenantId && file.stageId && process.steps.some((step) => step.id === file.stageId));
  return owner?.tenantId || fallback;
}

/** Give saved data a tenant for each bank, and keep later loads from creating them again. */
export function settleTenants(input: {
  prefs: TenantPrefs;
  users: User[];
  cases: CaseFile[];
  processes: ProcessProfile[];
  tenants?: Tenant[];
}) {
  const prefs: TenantPrefs = { ...input.prefs, tenantId: input.prefs.tenantId ?? "", platformId: input.prefs.platformId || "bharatnyay" };
  let processes = input.processes.map((process) => ({ ...process }));
  let tenants: Tenant[] = (input.tenants ?? []).map((tenant) => ({
    ...tenant,
    adminEmail: tenant.adminEmail || "",
    settings: {
      ...tenant.settings,
      locale: tenant.settings.locale ?? "en",
      menu: tenant.settings.menu ?? prefs.menu,
      collapsed: tenant.settings.collapsed ?? prefs.collapsed,
    },
  }));

  if (!tenants.length) {
    const banks = processes.filter((process) => process.track === "HDR");
    const seeds = banks.length ? banks : processes.filter((process) => process.id !== "odr").slice(0, 1);
    const base = seeds.length ? seeds : processes.slice(0, 1);
    tenants = base.map((process) => {
      const tenant = {
        id: process.id,
        name: process.bank,
        code: codeOf(process.bank, process.id),
        active: true,
        adminEmail: "",
        settings: settingsFrom(prefs, process.bank, process.id, process.logo ?? null),
      };
      tenant.adminEmail = tenantAdmin(tenant).email;
      return tenant;
    });
    if (!tenants.length) {
      const tenant = { id: "sulh", name: prefs.orgName || "Sulh", code: "SULH", active: true, adminEmail: "", settings: settingsFrom(prefs, prefs.orgName || "Sulh", prefs.processId, prefs.logo) };
      tenant.adminEmail = tenantAdmin(tenant).email;
      tenants = [tenant];
    }
    processes = processes.map((process) => {
      const tenant = tenants.find((item) => item.id === process.id);
      return tenant ? { ...process, tenantId: tenant.id } : process;
    });
  }

  const fallback = tenants.find((tenant) => tenant.id === prefs.processId)?.id || tenants.find((tenant) => tenant.settings.processId === prefs.processId)?.id || tenants[0]?.id || "";
  const cases = input.cases.map((file) => (file.tenantId ? file : { ...file, tenantId: matchCase(file, tenants, processes, fallback) }));
  let users = input.users.map((user) => {
    if (user.role === "super_admin" || user.role === "admin") return { ...user, role: "super_admin" as const, tenantId: "" };
    if (user.tenantId) return user;
    return { ...user, tenantId: fallback };
  });
  for (const tenant of tenants) {
    if (users.some((user) => user.tenantId === tenant.id && user.role === "tenant_admin")) continue;
    const admin = tenantAdmin(tenant);
    if (users.some((user) => user.email.toLowerCase() === admin.email.toLowerCase())) continue;
    users = [...users, admin];
  }
  tenants = tenants.map((tenant) => {
    const platformId = platformForTenant(tenant);
    if (tenant.adminEmail) return { ...tenant, platformId };
    const admin = users.find((user) => user.tenantId === tenant.id && user.role === "tenant_admin");
    return { ...tenant, platformId, adminEmail: admin?.email || tenant.adminEmail };
  });
  return { tenants, users, processes, cases, prefs };
}

const SAMPLE_TENANTS: { id: string; name: string; code: string; platformId: "bharatnyay" | "sulh"; dataset: DatasetKey; currency: CurrencyCode; theme: ThemeKey; processId: string }[] = [
  { id: "hdfc", name: "HDB", code: "HDB", platformId: "bharatnyay", dataset: "in", currency: "INR", theme: "hdfc", processId: "hdfc" },
  { id: "idfc", name: "IDFC", code: "IDFC", platformId: "bharatnyay", dataset: "in", currency: "INR", theme: "emerald", processId: "idfc" },
  { id: "wadi", name: "Wadi Finance", code: "WADI", platformId: "sulh", dataset: "uae", currency: "AED", theme: "navy", processId: "odr" },
  { id: "sahel", name: "Sahel Credit", code: "SAHEL", platformId: "sulh", dataset: "uae", currency: "AED", theme: "sand", processId: "odr" },
];

/** Each platform keeps two tenants. A tenant with no cases receives a sample set, and existing cases stay. */
export function ensurePlatformSamples(input: {
  prefs: TenantPrefs;
  users: User[];
  cases: CaseFile[];
  processes: ProcessProfile[];
  tenants?: Tenant[];
}) {
  const tenants = [...(input.tenants ?? [])];
  for (const spec of SAMPLE_TENANTS) {
    if (tenants.some((item) => item.id === spec.id)) continue;
    const tenant: Tenant = {
      id: spec.id,
      name: spec.name,
      code: spec.code,
      active: true,
      adminEmail: "",
      platformId: spec.platformId,
      settings: settingsFrom({ ...input.prefs, theme: spec.theme, currency: spec.currency, dataset: spec.dataset }, spec.name, spec.processId, null),
    };
    tenants.push(tenant);
  }
  const used = new Set(input.cases.map((file) => file.id));
  let serial = 9001;
  const takeId = () => {
    while (used.has(String(serial))) serial += 1;
    const id = String(serial);
    serial += 1;
    used.add(id);
    return id;
  };
  const packs: Record<DatasetKey, CaseFile[]> = { in: seedCases("in"), uae: seedCases("uae") };
  let cases = [...input.cases];
  for (const spec of SAMPLE_TENANTS) {
    if (cases.some((file) => file.tenantId === spec.id)) continue;
    const pack = packs[spec.dataset];
    const offset = spec.id === "idfc" || spec.id === "sahel" ? 8 : 0;
    const slice = pack.slice(offset, offset + 8);
    const chosen = slice.length ? slice : pack.slice(0, 8);
    cases = cases.concat(chosen.map((file) => {
      const id = takeId();
      return { ...file, id, caseNumber: `${spec.code}/2026/${id}`, tenantId: spec.id, lender: spec.name, claimant: spec.name };
    }));
  }
  return settleTenants({ ...input, tenants, cases });
}
