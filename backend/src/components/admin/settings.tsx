"use client";

import { SULHE, WORDS } from "@/lib/site";
import { useMemo, useRef, useState } from "react";
import { Shell } from "@/components/admin/Shell";
import { Briefcase, Building2, Check, FileText, Gavel, Landmark, Pencil, Plus, RotateCcw, Save, ShieldCheck, Trash2, UserPlus, UserRound, type LucideIcon } from "lucide-react";
import { Modal } from "@/components/admin/kit";
import { useRegistry } from "@/components/admin/store";
import { CAPABILITY_AR, FIELD_AR, MASTER_AR, ROLE_AR, useLocale, useT } from "@/components/admin/i18n";
import {
  CAPABILITIES,
  MASTER_META,
  PLACEHOLDERS,
  ROLES,
  type Channel,
  type MasterKey,
  type DeskRole,
  type Template,
  type TemplateKind,
  type User,
} from "@/data/masters";
import { geoLabel } from "@/data/registry";
import type { Locale } from "@/lib/paths";
import { adminCopy } from "@/components/admin/copy";
import { defaultMenus, MENU_KEYS, menusFor, type NavKey } from "@/lib/session";

function roleName(code: DeskRole, locale: Locale) {
  if (locale === "ar") return ROLE_AR[code].name;
  return ROLES.find((role) => role.code === code)?.name ?? code;
}

const ROLE_ICON: Record<DeskRole, LucideIcon> = {
  super_admin: ShieldCheck,
  tenant_admin: Building2,
  admin: ShieldCheck,
  case_manager: Briefcase,
  arbitrator: Gavel,
  finance: Landmark,
  lender: Building2,
  customer: UserRound,
};

function RoleMark({ code, size = 13 }: { code: DeskRole; size?: number }) {
  const Icon = ROLE_ICON[code];
  return <Icon size={size} strokeWidth={2.1} aria-hidden />;
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function Switch({ on, onChange, label }: { on: boolean; onChange: (value: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className="st-switch" data-on={on} onClick={() => onChange(!on)}>
      <span />
    </button>
  );
}

function Picker({ options, value, onChange }: { options: string[]; value: string[]; onChange: (value: string[]) => void }) {
  return (
    <div className="st-picks">
      {options.map((option) => {
        const on = value.includes(option);
        return (
          <button
            key={option}
            type="button"
            data-on={on}
            onClick={() => onChange(on ? value.filter((item) => item !== option) : [...value, option])}
          >
            {option}
          </button>
        );
      })}
    </div>
  );
}

function menuLabel(key: NavKey, locale: Locale) {
  return adminCopy(locale)[key];
}

function MenuAccess({ draft, onChange }: { draft: User; onChange: (menus: NavKey[] | undefined) => void }) {
  const registry = useRegistry();
  const t = useT();
  const locale = useLocale();
  const roleMenus = menusFor(draft.role, registry.roleMenus);
  const custom = draft.menus !== undefined;
  const shown = custom ? menusFor(draft.role, registry.roleMenus, draft.menus) : roleMenus;
  return (
    <div className="st-field">
      <span>{t("Menus", "القوائم")}</span>
      <div className="st-inline">
        <Switch on={custom} onChange={(on) => onChange(on ? roleMenus : undefined)} label={t("Override menus", "تخصيص القوائم")} />
        <small>
          {custom
            ? t("This person sees only the menus you tick. The role default is ignored.", "يرى هذا الشخص القوائم التي تحددها فقط. يُتجاهل افتراضي الدور.")
            : t("Following the role. These menus are visible by default.", "يتبع الدور. هذه القوائم ظاهرة افتراضياً.")}
        </small>
      </div>
      <div className="st-menu-grid" data-locked={custom ? "false" : "true"}>
        {MENU_KEYS.map((key) => {
          const on = shown.includes(key);
          const flip = () => onChange(on ? shown.filter((item) => item !== key) : [...shown, key]);
          return (
            <div key={key} className="st-menu-item" data-on={on} onClick={() => custom && flip()}>
              <b>{menuLabel(key, locale)}</b>
              <span onClick={(event) => event.stopPropagation()}>
                <Switch on={on} onChange={() => custom && flip()} label={menuLabel(key, locale)} />
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const BLANK_USER: User = {
  id: "",
  name: "",
  email: "",
  phone: "",
  role: "case_manager",
  active: true,
  emirates: [],
  branches: [],
  lender: "",
  notes: "",
};

function UserDialog({ user, onClose }: { user: User; onClose: () => void }) {
  const registry = useRegistry();
  const t = useT();
  const locale = useLocale();
  const [draft, setDraft] = useState<User>(user);
  const [error, setError] = useState("");
  const set = <K extends keyof User>(key: K, value: User[K]) => setDraft((prev) => ({ ...prev, [key]: value }));
  const emirates = registry.masters.emirates.filter((row) => row.active).map((row) => row.name);
  const branches = registry.masters.branches.filter((row) => row.active).map((row) => row.name);
  const lenders = registry.masters.lenders.filter((row) => row.active).map((row) => row.name);
  const roles = ROLES.filter((item) => item.code !== "admin" && (registry.viewer?.role === "tenant_admin" ? item.code !== "super_admin" : true));
  const role = roles.find((item) => item.code === draft.role) ?? roles[0];
  const scoped = draft.role === "case_manager" || draft.role === "customer";

  function save() {
    if (!draft.name.trim()) return setError(t("Enter a name.", "أدخل الاسم."));
    if (!/^\S+@\S+\.\S+$/.test(draft.email)) return setError(t("Enter a valid email.", "أدخل بريداً إلكترونياً صحيحاً."));
    if (draft.role === "lender" && !draft.lender) return setError(t("Choose the lender this user belongs to.", "اختر الممول الذي يتبعه المستخدم."));
    registry.saveUser({ ...draft, id: draft.id || `u${Date.now()}` });
    onClose();
  }

  return (
    <Modal
      title={user.id ? t("Edit user", "تعديل مستخدم") : t("New user", "مستخدم جديد")}
      subtitle={t("Role decides what this person can see and do.", "يحدد الدور ما يمكن لهذا الشخص رؤيته وفعله.")}
      onClose={onClose}
      size="lg"
      footer={
        <>
          {error ? <span className="im-error-inline">{error}</span> : null}
          <span style={{ flex: 1 }} />
          <button type="button" className="dk-btn" onClick={onClose}>
            {t("Cancel", "إلغاء")}
          </button>
          <button type="button" className="dk-btn solid" onClick={save}>
            {user.id ? t("Save changes", "حفظ التغييرات") : t("Create user", "إنشاء المستخدم")}
          </button>
        </>
      }
    >
      <div className="st-form">
        <label>
          <span>{t("Full name", "الاسم الكامل")}</span>
          <input value={draft.name} onChange={(event) => set("name", event.target.value)} autoFocus />
        </label>
        <label>
          <span>{t("Email (login)", "البريد (تسجيل الدخول)")}</span>
          <input type="email" value={draft.email} onChange={(event) => set("email", event.target.value)} />
        </label>
        <label>
          <span>{t("Phone", "الهاتف")}</span>
          <input value={draft.phone} onChange={(event) => set("phone", event.target.value)} placeholder="+971" />
        </label>
        <label>
          <span>{t("Status", "الحالة")}</span>
          <div className="st-inline">
            <Switch on={draft.active} onChange={(value) => set("active", value)} label={t("Active", "نشط")} />
            <small>{draft.active ? t("Active, can sign in", "نشط، يمكنه الدخول") : t("Inactive, blocked", "غير نشط، محظور")}</small>
          </div>
        </label>
      </div>

      <div className="st-field">
        <span>{t("Role", "الدور")}</span>
        <div className="st-roles">
          {roles.map((item) => (
            <button key={item.code} type="button" data-on={draft.role === item.code} onClick={() => set("role", item.code)}>
              <b>
                <RoleMark code={item.code} />
                {roleName(item.code, locale)}
              </b>
              <small>{locale === "ar" ? ROLE_AR[item.code].summary : item.summary}</small>
            </button>
          ))}
        </div>
        <p className="st-hint">
          {t("Can:", "الصلاحيات:")} {(role?.can ?? []).map((item) => (locale === "ar" ? CAPABILITY_AR[item] : item)).join(" · ")}
        </p>
      </div>

      <MenuAccess draft={draft} onChange={(menus) => set("menus", menus)} />

      {draft.role === "lender" ? (
        <label className="st-field">
          <span>{t(...WORDS.client)}</span>
          <select value={draft.lender} onChange={(event) => set("lender", event.target.value)}>
            <option value="">{t("Choose…", "اختر…")}</option>
            {lenders.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
      ) : null}

      {scoped ? (
        <>
          <div className="st-field">
            <span>{t("State scope", "نطاق الولايات")}</span>
            <Picker options={emirates} value={draft.emirates} onChange={(value) => set("emirates", value)} />
          </div>
          {draft.role === "case_manager" ? (
            <div className="st-field">
              <span>{t("Branch scope", "نطاق الفروع")}</span>
              <Picker options={branches} value={draft.branches} onChange={(value) => set("branches", value)} />
            </div>
          ) : null}
        </>
      ) : null}

      <label className="st-field">
        <span>{t("Notes", "ملاحظات")}</span>
        <input value={draft.notes} onChange={(event) => set("notes", event.target.value)} placeholder={t("Specialism, escalation, panel details", "التخصص، التصعيد، تفاصيل الهيئة")} />
      </label>
    </Modal>
  );
}

export function UsersScreen({ locale, embedded }: { locale: Locale; embedded?: boolean }) {
  const registry = useRegistry();
  const t = useT();
  const [role, setRole] = useState<DeskRole | "all">("all");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<User | null>(null);
  const listed = ROLES.filter((item) => item.code !== "admin" && (registry.viewer?.role === "tenant_admin" ? item.code !== "super_admin" : true));

  const load = useMemo(() => {
    const map = new Map<string, number>();
    for (const file of registry.cases) {
      if (file.locked) continue;
      for (const name of [file.caseManager, file.arbitrator, file.customer]) {
        if (name) map.set(name, (map.get(name) ?? 0) + 1);
      }
    }
    return map;
  }, [registry.cases]);

  const needle = query.trim().toLowerCase();
  const rows = registry.users.filter(
    (user) => (role === "all" || user.role === role) && (!needle || `${user.name} ${user.email}`.toLowerCase().includes(needle)),
  );

  const page = (
    <>
      <div className={embedded ? "tn-embed" : "dk-page"}>
        <header className="dk-head">
          <div>
            <h1>{t("Users", "المستخدمون")}</h1>
            <p>
              {registry.tenant
                ? t(`People who work for ${registry.tenant.name}. A tenant admin adds case managers, arbitrators, and the rest of this bank.`, `العاملون لدى ${registry.tenant.name}. يضيف مسؤول الجهة مديري القضايا والمحكمين وبقية هذا البنك.`)
                : t(SULHE ? "Staff, arbitrators and clients who can sign in. Active case managers and arbitrators are assigned automatically by the workflow." : "Create staff, panel, lender, and customer accounts. Active case managers and arbitrators are assigned automatically by the workflow.", "أنشئ حسابات الموظفين والهيئة والممولين والعملاء. يُعيَّن مديرو القضايا والمحكمون النشطون تلقائياً حسب مسار العمل.")}
            </p>
          </div>
          <div className="dk-tools">
            <div className="dk-search">
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("Search name or email", "ابحث بالاسم أو البريد")} />
            </div>
            <button type="button" className="dk-btn solid" onClick={() => setEditing(BLANK_USER)}>
              <UserPlus size={14} /> {t("New user", "مستخدم جديد")}
            </button>
          </div>
        </header>

        <div className="dk-chips">
          <button type="button" data-on={role === "all"} onClick={() => setRole("all")}>
            {t("All", "الكل")} <em>{registry.users.length}</em>
          </button>
          {listed.map((item) => (
            <button key={item.code} type="button" data-on={role === item.code} onClick={() => setRole(item.code)}>
              <RoleMark code={item.code} size={12} />
              {roleName(item.code, locale)} <em>{registry.users.filter((user) => user.role === item.code).length}</em>
            </button>
          ))}
        </div>

        <div className="dk-panel dk-table-wrap">
          <table className="dk-table">
            <thead>
              <tr>
                <th>{t("User", "المستخدم")}</th>
                <th>{t("Role", "الدور")}</th>
                <th>{t("Menus", "القوائم")}</th>
                <th>{t("Scope", "النطاق")}</th>
                <th>{t("Phone", "الهاتف")}</th>
                <th>{t("Open cases", "قضايا مفتوحة")}</th>
                <th>{t("Active", "نشط")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((user) => (
                <tr key={user.id}>
                  <td>
                    <span className="st-user">
                      <i>{initials(user.name)}</i>
                      <span>
                        <b>{user.name}</b>
                        <small>{user.email}</small>
                      </span>
                    </span>
                  </td>
                  <td>
                    <span className="dk-pill" data-role={user.role}>
                      <RoleMark code={user.role} />
                      {roleName(user.role, locale)}
                    </span>
                  </td>
                  <td>{user.menus ? t("Custom", "مخصص") : t("Role default", "افتراضي الدور")}</td>
                  <td className="st-scope">
                    {user.lender || [...user.emirates, ...user.branches].join(", ") || t("All states", "كل الولايات")}
                  </td>
                  <td>{user.phone || "—"}</td>
                  <td>{load.get(user.name) ?? 0}</td>
                  <td>
                    <Switch on={user.active} onChange={(value) => registry.saveUser({ ...user, active: value })} label={`${user.name} active`} />
                  </td>
                  <td>
                    <button type="button" className="dk-doc" onClick={() => setEditing(user)}>
                      <Pencil size={12} /> {t("Edit", "تعديل")}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <section className="dk-section">
          <h2>{t("Roles and permissions", "الأدوار والصلاحيات")}</h2>
          <div className="dk-panel dk-table-wrap">
            <table className="dk-table st-matrix">
              <thead>
                <tr>
                  <th>{t("Capability", "الصلاحية")}</th>
                  {listed.map((item) => (
                    <th key={item.code}>
                      <span className="st-rolehead">
                        <RoleMark code={item.code} size={12} />
                        {roleName(item.code, locale)}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {CAPABILITIES.map((capability) => (
                  <tr key={capability}>
                    <td>{locale === "ar" ? CAPABILITY_AR[capability] : capability}</td>
                    {listed.map((item) => (
                      <td key={item.code}>{item.can.includes(capability) ? <Check size={14} className="st-tick" /> : <span className="st-dash">—</span>}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      {editing ? <UserDialog user={editing} onClose={() => setEditing(null)} /> : null}
    </>
  );
  if (embedded) return page;
  return <Shell locale={locale}>{page}</Shell>;
}

type Section = MasterKey | "roles" | "templates";

function masterLabel(key: MasterKey, locale: Locale, dataset: "uae" | "in" = "uae") {
  if (key === "emirates" && dataset === "in") return locale === "ar" ? "الولايات" : "States";
  return locale === "ar" ? MASTER_AR[key] : MASTER_META[key].label;
}

function fieldLabel(label: string | undefined, locale: Locale) {
  return label && locale === "ar" ? (FIELD_AR[label] ?? label) : (label ?? "");
}

function groups(locale: Locale, dataset: "uae" | "in"): { label: string; items: { key: Section; label: string }[] }[] {
  const ar = locale === "ar";
  return [
    {
      label: ar ? "الوصول" : "Access",
      items: [
        { key: "roles", label: ar ? "قوائم الأدوار" : "Role menus" },
        { key: "templates", label: ar ? "قوالب الإشعارات" : "Notification templates" },
      ],
    },
    {
      label: ar ? "الجغرافيا" : "Geography",
      items: (["regions", "emirates", "locations", "branches"] as MasterKey[]).map((key) => ({ key, label: masterLabel(key, locale, dataset) })),
    },
    {
      label: ar ? "تجاري" : "Commercial",
      items: (["lenders", "products", "productClasses", "writeoffs", "lawFirms"] as MasterKey[]).map((key) => ({ key, label: masterLabel(key, locale, dataset) })),
    },
  ];
}

function MasterTable({ masterKey }: { masterKey: MasterKey }) {
  const registry = useRegistry();
  const t = useT();
  const locale = useLocale();
  const meta = MASTER_META[masterKey];
  const label = masterLabel(masterKey, locale, registry.prefs.dataset);
  const codeLabel = fieldLabel(meta.codeLabel, locale);
  const parentLabel = meta.parent === "emirates" ? geoLabel(registry.prefs.dataset, locale) : fieldLabel(meta.parentLabel, locale);
  const rows = registry.masters[masterKey];
  const parents = meta.parent ? registry.masters[meta.parent].map((row) => row.name) : [];
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [parent, setParent] = useState("");

  function add() {
    if (!name.trim()) return;
    registry.saveMaster(masterKey, { id: `m${Date.now()}`, name: name.trim(), code: code.trim(), parent, active: true });
    registry.notify(`${label}: “${name.trim()}” ${t("added.", "أُضيف.")}`);
    setName("");
    setCode("");
  }

  return (
    <div className="dk-panel">
      <div className="dk-panel-head">
        {label}
        <span>
          {rows.length} {t("records · edits save as you type", "سجلات · تُحفظ التعديلات أثناء الكتابة")}
        </span>
      </div>
      <div className="dk-table-wrap">
        <table className="dk-table st-edit">
          <thead>
            <tr>
              <th>{t("Name", "الاسم")}</th>
              <th>{codeLabel}</th>
              {meta.parent ? <th>{parentLabel}</th> : null}
              <th>{t("Active", "نشط")}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <tr className="st-new">
              <td>
                <input value={name} onChange={(event) => setName(event.target.value)} placeholder={t(`New ${meta.label.toLowerCase().replace(/s$/, "")}`, `إضافة إلى ${label}`)} onKeyDown={(event) => event.key === "Enter" && add()} />
              </td>
              <td>
                <input value={code} onChange={(event) => setCode(event.target.value)} placeholder={codeLabel} onKeyDown={(event) => event.key === "Enter" && add()} />
              </td>
              {meta.parent ? (
                <td>
                  <select value={parent} onChange={(event) => setParent(event.target.value)}>
                    <option value="">—</option>
                    {parents.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </td>
              ) : null}
              <td />
              <td>
                <button type="button" className="dk-btn solid" onClick={add} disabled={!name.trim()}>
                  <Plus size={14} /> {t("Add", "إضافة")}
                </button>
              </td>
            </tr>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>
                  <input value={row.name} onChange={(event) => registry.saveMaster(masterKey, { ...row, name: event.target.value })} />
                </td>
                <td>
                  <input value={row.code} onChange={(event) => registry.saveMaster(masterKey, { ...row, code: event.target.value })} />
                </td>
                {meta.parent ? (
                  <td>
                    <select value={row.parent} onChange={(event) => registry.saveMaster(masterKey, { ...row, parent: event.target.value })}>
                      <option value="">—</option>
                      {parents.map((item) => (
                        <option key={item}>{item}</option>
                      ))}
                    </select>
                  </td>
                ) : null}
                <td>
                  <Switch on={row.active} onChange={(value) => registry.saveMaster(masterKey, { ...row, active: value })} label={`${row.name} active`} />
                </td>
                <td>
                  <button type="button" className="st-remove" onClick={() => registry.removeMaster(masterKey, row.id)} aria-label={`${t("Remove", "حذف")} ${row.name}`}>
                    <Trash2 size={13} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function RoleMenus() {
  const registry = useRegistry();
  const t = useT();
  const locale = useLocale();
  const roles = ROLES.filter((item) => item.code !== "admin");
  const [role, setRole] = useState<DeskRole>(roles[0]?.code ?? "case_manager");
  const current = menusFor(role, registry.roleMenus);
  const custom = Boolean(registry.roleMenus[role]);
  const toggle = (key: NavKey) => {
    const next = current.includes(key) ? current.filter((item) => item !== key) : [...current, key];
    registry.saveRoleMenus(role, MENU_KEYS.filter((item) => next.includes(item)));
  };
  return (
    <div className="dk-panel">
      <div className="dk-panel-head">
        {t("Role menus", "قوائم الأدوار")}
        <span>{t("A user follows this role unless you override the menus on that user.", "يتبع المستخدم هذا الدور ما لم تخصّص قوائمه.")}</span>
      </div>
      <div className="dk-panel-body st-menus">
        <div className="st-menu-roles">
          {roles.map((item) => (
            <button key={item.code} type="button" data-on={role === item.code} onClick={() => setRole(item.code)}>
              <RoleMark code={item.code} size={14} />
              <span>
                <b>{roleName(item.code, locale)}</b>
                <small>{registry.roleMenus[item.code] ? t("Custom", "مخصص") : t("Default", "افتراضي")}</small>
              </span>
            </button>
          ))}
        </div>
        <div>
          <p className="st-hint">
            {custom
              ? t("Saved for this role. Reset returns the built-in menus.", "محفوظ لهذا الدور. الإعادة ترجع القوائم المدمجة.")
              : t("Built-in menus for this role. A change is saved for everyone with the role.", "القوائم المدمجة لهذا الدور. أي تغيير يُحفظ لكل من يحمل الدور.")}
          </p>
          <div className="st-menu-grid">
            {MENU_KEYS.map((key) => {
              const on = current.includes(key);
              return (
                <div key={key} className="st-menu-item" data-on={on} onClick={() => toggle(key)}>
                  <b>{menuLabel(key, locale)}</b>
                  <span onClick={(event) => event.stopPropagation()}>
                    <Switch on={on} onChange={() => toggle(key)} label={menuLabel(key, locale)} />
                  </span>
                </div>
              );
            })}
          </div>
          {custom ? (
            <button type="button" className="dk-btn" onClick={() => registry.saveRoleMenus(role, null)}>
              <RotateCcw size={14} /> {t("Reset to default", "إعادة للافتراضي")} ({defaultMenus(role).length})
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

const KINDS: TemplateKind[] = ["notice", "hearing", "interim", "award", "invoice"];
const CHANNELS: Channel[] = ["Email", "SMS", "WhatsApp", "Registered post"];

function TemplateEditor() {
  const registry = useRegistry();
  const t = useT();
  const [selected, setSelected] = useState(registry.templates[0]?.id ?? "");
  const current = registry.templates.find((item) => item.id === selected);
  const [draft, setDraft] = useState<Template | null>(current ?? null);
  const body = useRef<HTMLTextAreaElement>(null);

  function choose(template: Template) {
    setSelected(template.id);
    setDraft(template);
  }

  function create() {
    const template: Template = {
      id: `tpl-${Date.now()}`,
      name: "New template",
      kind: "notice",
      channels: ["Email"],
      active: true,
      subject: "{stage} | Case {case_number}",
      body: "Dear {customer_name},\n\n",
    };
    registry.saveTemplate(template);
    choose(template);
  }

  function insert(token: string) {
    if (!draft) return;
    const area = body.current;
    const text = `{${token}}`;
    const start = area?.selectionStart ?? draft.body.length;
    const end = area?.selectionEnd ?? draft.body.length;
    const next = draft.body.slice(0, start) + text + draft.body.slice(end);
    setDraft({ ...draft, body: next });
    requestAnimationFrame(() => {
      area?.focus();
      area?.setSelectionRange(start + text.length, start + text.length);
    });
  }

  function preview() {
    if (!draft) return;
    registry.saveTemplate(draft);
    const sample = registry.cases.find((file) => file.arbitrator) ?? registry.cases[0];
    if (sample) registry.openDoc({ caseId: sample.id, kind: draft.kind, title: `${draft.name} (preview)` });
  }

  const usedBy = registry.flow.filter((stage) => stage.template === draft?.id).map((stage) => stage.name);

  return (
    <div className="st-tpl">
      <div className="dk-panel st-tpl-list">
        <div className="dk-panel-head">
          {t("Templates", "القوالب")}
          <button type="button" className="dk-doc" onClick={create}>
            <Plus size={12} /> {t("New", "جديد")}
          </button>
        </div>
        <ul>
          {registry.templates.map((template) => (
            <li key={template.id}>
              <button type="button" data-on={template.id === selected} onClick={() => choose(template)}>
                <b>{template.name}</b>
                <small>
                  {template.kind} · {template.channels.join(", ")}
                  {template.active ? "" : ` · ${t("inactive", "غير نشط")}`}
                </small>
              </button>
            </li>
          ))}
        </ul>
      </div>

      {draft ? (
        <div className="dk-panel">
          <div className="dk-panel-head">
            {draft.name}
            <span>{usedBy.length ? `${t("Used by", "مستخدم في")} ${usedBy.join(", ")}` : t("Not linked to a workflow stage", "غير مرتبط بمرحلة")}</span>
          </div>
          <div className="dk-panel-body">
            <div className="st-form">
              <label>
                <span>{t("Name", "الاسم")}</span>
                <input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
              </label>
              <label>
                <span>{t("Document type", "نوع المستند")}</span>
                <select value={draft.kind} onChange={(event) => setDraft({ ...draft, kind: event.target.value as TemplateKind })}>
                  {KINDS.map((kind) => (
                    <option key={kind} value={kind}>
                      {kind}
                    </option>
                  ))}
                </select>
              </label>
              <div className="st-field st-span">
                <span>{t("Channels", "القنوات")}</span>
                <Picker
                  options={CHANNELS}
                  value={draft.channels}
                  onChange={(value) => setDraft({ ...draft, channels: value as Channel[] })}
                />
              </div>
              <label>
                <span>{t("Active", "نشط")}</span>
                <div className="st-inline">
                  <Switch on={draft.active} onChange={(value) => setDraft({ ...draft, active: value })} label={t("Active", "نشط")} />
                </div>
              </label>
            </div>
            <label className="st-field">
              <span>{t("Subject", "الموضوع")}</span>
              <input value={draft.subject} onChange={(event) => setDraft({ ...draft, subject: event.target.value })} />
            </label>
            <div className="st-field">
              <span>{t("Body", "النص")}</span>
              <div className="st-tokens">
                {PLACEHOLDERS.map((token) => (
                  <button key={token} type="button" onClick={() => insert(token)}>
                    {`{${token}}`}
                  </button>
                ))}
              </div>
              <textarea ref={body} rows={12} value={draft.body} onChange={(event) => setDraft({ ...draft, body: event.target.value })} />
            </div>
            <div className="st-actions">
              <button
                type="button"
                className="st-remove"
                onClick={() => {
                  registry.removeTemplate(draft.id);
                  const next = registry.templates.find((item) => item.id !== draft.id);
                  if (next) choose(next);
                  else setDraft(null);
                }}
              >
                <Trash2 size={13} /> {t("Delete", "حذف")}
              </button>
              <span style={{ flex: 1 }} />
              <button type="button" className="dk-btn" onClick={preview}>
                <FileText size={14} /> {t("Save and preview PDF", "حفظ ومعاينة PDF")}
              </button>
              <button type="button" className="dk-btn solid" onClick={() => registry.saveTemplate(draft)}>
                <Save size={14} /> {t("Save template", "حفظ القالب")}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="dk-panel dk-panel-body">{t("No template selected.", "لم يتم اختيار قالب.")}</div>
      )}
    </div>
  );
}

export function MastersScreen({ locale }: { locale: Locale }) {
  const registry = useRegistry();
  const [section, setSection] = useState<Section>("roles");
  const t = useT();

  return (
    <Shell locale={locale}>
      <div className="dk-page">
        <header className="dk-head">
          <div>
            <h1>{t("Masters", "البيانات الأساسية")}</h1>
            <p>{t("Map each role to the menus it can see, then override a person when you need to. The case path itself runs from the workflow diagram.", "اربط كل دور بالقوائم التي يراها، ثم خصّص شخصاً عند الحاجة. مسار القضية نفسه يسير من مخطط العمل.")}</p>
          </div>
          <div className="dk-tools">
            <button type="button" className="dk-btn" onClick={registry.resetDemo}>
              <RotateCcw size={14} /> {t("Reset demo data", "إعادة البيانات التجريبية")}
            </button>
          </div>
        </header>
        <div className="st-layout">
          <nav className="st-nav">
            {groups(locale, registry.prefs.dataset).map((group) => (
              <div key={group.label}>
                <p>{group.label}</p>
                {group.items.map((item) => (
                  <button key={item.key} type="button" data-on={section === item.key} onClick={() => setSection(item.key)}>
                    {item.label}
                    {item.key in MASTER_META ? <em>{registry.masters[item.key as MasterKey].length}</em> : null}
                  </button>
                ))}
              </div>
            ))}
          </nav>
          <div className="st-main">
            {section === "roles" ? <RoleMenus /> : null}
            {section === "templates" ? <TemplateEditor /> : null}
            {section in MASTER_META ? <MasterTable key={section} masterKey={section as MasterKey} /> : null}
          </div>
        </div>
      </div>
    </Shell>
  );
}
