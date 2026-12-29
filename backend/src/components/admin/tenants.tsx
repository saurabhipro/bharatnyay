"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Landmark, Plus, Settings, Users, Workflow } from "lucide-react";
import { ProcessMaster } from "@/components/admin/processes";
import { BrandingCard, SettingsBoard } from "@/components/admin/preferences";
import { UsersScreen } from "@/components/admin/settings";
import { Shell } from "@/components/admin/Shell";
import { Modal } from "@/components/admin/kit";
import { useRegistry } from "@/components/admin/store";
import type { CurrencyCode } from "@/lib/currency";
import { DEFAULT_FONTS, type FontChoice, type ThemeKey } from "@/lib/themes";
import { localePath, type Locale } from "@/lib/paths";
import type { DatasetKey } from "@/data/registry";
import { LIVE } from "@/lib/site";

function tx(locale: Locale, en: string, ar: string) {
  return locale === "ar" ? ar : en;
}

type Tab = "profile" | "settings" | "users" | "workflow";

function TenantDialog({
  locale,
  tenantId,
  returnTo,
  onClose,
}: {
  locale: Locale;
  tenantId: string | null;
  returnTo: string;
  onClose: () => void;
}) {
  const registry = useRegistry();
  const openRef = useRef(registry.openTenant);
  const closeRef = useRef(registry.closeTenant);
  openRef.current = registry.openTenant;
  closeRef.current = registry.closeTenant;

  useEffect(() => {
    if (tenantId) openRef.current(tenantId);
    return () => {
      if (returnTo) openRef.current(returnTo);
      else closeRef.current();
    };
  }, [tenantId, returnTo]);

  const [born, setBorn] = useState<string | null>(tenantId);
  const current = born ? registry.tenants.find((item) => item.id === born) : undefined;
  const ready = Boolean(current && registry.tenant?.id === current.id);
  const [tab, setTab] = useState<Tab>("profile");
  const [name, setName] = useState(current?.name ?? "");
  const [product, setProduct] = useState(current?.settings.orgName ?? "");
  const [code, setCode] = useState(current?.code ?? "");
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState(current?.adminEmail ?? "");
  const [theme, setTheme] = useState<ThemeKey>(current?.settings.theme ?? registry.platform.theme);
  const [logo, setLogo] = useState<string | null>(current?.settings.logo ?? null);
  const [language, setLanguage] = useState<Locale>(current?.settings.locale ?? registry.platform.locale);
  const [sample, setSample] = useState<DatasetKey | "">(current ? current.settings.dataset : registry.platform.dataset);
  const [currency, setCurrency] = useState<CurrencyCode>(current?.settings.currency ?? registry.platform.currency);
  const [fonts, setFonts] = useState<FontChoice>(current?.settings.fonts ?? DEFAULT_FONTS);
  const [menu, setMenu] = useState<"top" | "side">(current?.settings.menu ?? "top");
  const [collapsed, setCollapsed] = useState(current?.settings.collapsed ?? false);

  const pickTheme = (key: ThemeKey) => {
    setTheme(key);
    if (current) registry.savePrefs({ theme: key });
  };

  const pickFonts = (next: FontChoice) => {
    setFonts(next);
    if (current) registry.savePrefs({ fonts: next });
  };

  const pickMenu = (next: "top" | "side") => {
    setMenu(next);
    if (current) registry.savePrefs({ menu: next });
  };

  const pickCollapsed = (next: boolean) => {
    setCollapsed(next);
    if (current) registry.savePrefs({ collapsed: next });
  };

  const pickLanguage = (next: Locale) => {
    setLanguage(next);
    if (current) registry.savePrefs({ locale: next });
  };

  const pickCurrency = (next: CurrencyCode) => {
    setCurrency(next);
    if (current) registry.savePrefs({ currency: next });
  };

  const pickSample = (next: DatasetKey | "") => {
    if (!current) {
      setSample(next);
      if (next) setCurrency(next === "in" ? "INR" : "AED");
      return;
    }
    if (!next || next === current.settings.dataset) {
      setSample(next || current.settings.dataset);
      return;
    }
    const title = next === "in" ? "India" : "UAE";
    if (!window.confirm(tx(locale, `Replace ${current.name}'s cases with the ${title} sample?`, `استبدال قضايا ${current.name} بعينة ${title}؟`))) return;
    setSample(next);
    registry.loadSample(next);
    setCurrency(next === "in" ? "INR" : "AED");
  };

  const save = () => {
    if (!current) {
      const dataset: DatasetKey = sample || "in";
      const id = registry.createTenant({
        name,
        product,
        code,
        adminName,
        adminEmail,
        theme,
        logo,
        locale: language,
        dataset,
        sample: sample !== "",
        fonts,
        menu,
        collapsed,
        currency,
      });
      if (id) {
        setBorn(id);
        setTab("users");
      }
      return;
    }
    registry.patchTenant(current.id, {
      name,
      code,
      settings: { orgName: product, locale: language, currency, dataset: sample || current.settings.dataset },
    });
  };

  const tabs: { id: Tab; label: string; icon: typeof Settings; needsTenant?: boolean }[] = [
    { id: "profile", label: tx(locale, "Details", "البيانات"), icon: Building2 },
    { id: "settings", label: tx(locale, "Settings", "الإعدادات"), icon: Settings },
    { id: "users", label: tx(locale, "Users", "المستخدمون"), icon: Users, needsTenant: true },
    { id: "workflow", label: tx(locale, "Workflow", "مسار العمل"), icon: Workflow, needsTenant: true },
  ];

  return (
    <Modal
      title={current ? current.name : tx(locale, "New tenant", "جهة جديدة")}
      subtitle={
        current
          ? tx(locale, "Logo, theme, users and workflow for this tenant. The tenant admin sees the same settings after they sign in.", "الشعار والألوان والمستخدمون ومسار العمل لهذه الجهة. يراها مسؤول الجهة بعد تسجيل الدخول.")
          : tx(locale, "Create the tenant, then add its users and workflow in the other tabs.", "أنشئ الجهة، ثم أضف مستخدميها ومسار عملها من التبويبات الأخرى.")
      }
      size="xl"
      className="tn-dialog"
      onClose={onClose}
      footer={
        tab === "profile" || !current ? (
          <button type="button" className="dk-btn solid" onClick={save}>
            {current ? tx(locale, "Save details", "حفظ البيانات") : (<><Plus size={14} /> {tx(locale, "Create tenant", "إنشاء الجهة")}</>)}
          </button>
        ) : null
      }
    >
      <div className="tn-tabs" role="tablist">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            data-on={tab === item.id}
            disabled={item.needsTenant && !ready}
            title={item.needsTenant && !ready ? tx(locale, "Create the tenant first", "أنشئ الجهة أولاً") : undefined}
            onClick={() => setTab(item.id)}
          >
            <item.icon size={14} />
            {item.label}
          </button>
        ))}
      </div>

      {tab === "profile" ? (
        <>
          <div className="st-form">
            <label>
              <span>{tx(locale, "Tenant name", "اسم الجهة")}</span>
              <input value={name} onChange={(event) => setName(event.target.value)} placeholder="ICICI Bank" />
            </label>
            <label>
              <span>{tx(locale, "Short code", "الرمز المختصر")}</span>
              <input value={code} onChange={(event) => setCode(event.target.value)} placeholder="ICICI" />
            </label>
            {current ? (
              <label>
                <span>{tx(locale, "Tenant admin email", "بريد مسؤول الجهة")}</span>
                <input value={current.adminEmail || "—"} readOnly />
              </label>
            ) : (
              <>
                <label>
                  <span>{tx(locale, "Tenant admin name", "اسم مسؤول الجهة")}</span>
                  <input value={adminName} onChange={(event) => setAdminName(event.target.value)} placeholder={tx(locale, "ICICI Admin", "مسؤول ICICI")} />
                </label>
                <label>
                  <span>{tx(locale, "Tenant admin email", "بريد مسؤول الجهة")}</span>
                  <input type="email" value={adminEmail} onChange={(event) => setAdminEmail(event.target.value)} placeholder="admin@icici.example" />
                </label>
              </>
            )}
          </div>
          <div className="pf-grid">
            <BrandingCard
              locale={locale}
              orgName={product}
              logo={logo}
              onOrgName={(value) => {
                setProduct(value);
                if (current) registry.savePrefs({ orgName: value });
              }}
              onLogo={(value) => {
                setLogo(value);
                if (current) registry.savePrefs({ logo: value });
              }}
            />
          </div>
        </>
      ) : null}

      {tab === "settings" ? (
        <div className="pf-grid">
          <SettingsBoard
            locale={locale}
            language={language}
            menu={menu}
            collapsed={collapsed}
            dataset={sample === "uae" ? "uae" : "in"}
            currency={currency}
            fonts={fonts}
            theme={theme}
            orgName={product}
            logo={logo}
            branding={false}
            sampleDetail={
              current
                ? tx(locale, "Replaces this tenant's sample cases. Other tenants stay as they are. Currency switches with the set.", "يستبدل القضايا التجريبية لهذه الجهة. تبقى الجهات الأخرى كما هي. وتتبدل العملة مع المجموعة.")
                : tx(locale, "Sample cases are created with this tenant. Currency switches with the set.", "تُنشأ القضايا التجريبية مع هذه الجهة. وتتبدل العملة مع المجموعة.")
            }
            onLanguage={pickLanguage}
            onMenu={pickMenu}
            onCollapsed={pickCollapsed}
            onDataset={pickSample}
            onCurrency={pickCurrency}
            onFonts={pickFonts}
            onTheme={pickTheme}
            onOrgName={(value) => {
              setProduct(value);
              if (current) registry.savePrefs({ orgName: value });
            }}
            onLogo={(value) => {
              setLogo(value);
              if (current) registry.savePrefs({ logo: value });
            }}
          />
        </div>
      ) : null}

      {tab === "users" && ready ? <UsersScreen locale={locale} embedded /> : null}
      {tab === "workflow" && ready ? (
        <>
          <p className="tn-note">
            {tx(
              locale,
              "This workflow is attached to the tenant. The tenant admin uses it and cannot change the stages.",
              "مسار العمل هذا مرتبط بالجهة. يستخدمه مسؤول الجهة ولا يستطيع تغيير المراحل.",
            )}
          </p>
          <ProcessMaster />
        </>
      ) : null}
    </Modal>
  );
}

/** On real data: the platform first, then every tenant under it with its cases. A click opens the cases of that tenant. */
function LiveTenants({ locale }: { locale: Locale }) {
  const registry = useRegistry();
  const router = useRouter();
  const { platform, tenants, allCases } = registry;
  const go = (id: string) => {
    if (id) registry.openTenant(id);
    else registry.closeTenant();
    router.push(localePath(locale, "/workspace/matters"));
  };
  const rows = [
    { id: "", name: platform.name, note: tx(locale, "Platform", "المنصة"), files: allCases },
    ...tenants.map((item) => ({ id: item.id, name: item.name, note: tx(locale, `Tenant of ${platform.name}`, `جهة على ${platform.nameAr}`), files: allCases.filter((file) => file.tenantId === item.id) })),
  ];
  return (
    <div className="dk-panel dk-table-wrap">
      <table className="dk-table">
        <thead>
          <tr>
            <th>{tx(locale, "Name", "الاسم")}</th>
            <th>{tx(locale, "Cases", "القضايا")}</th>
            <th>{tx(locale, "Open", "المفتوحة")}</th>
            <th>{tx(locale, "Closed", "المغلقة")}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((item) => {
            const closed = item.files.filter((file) => file.locked).length;
            return (
              <tr key={item.id || "platform"} onClick={() => go(item.id)} style={{ cursor: "pointer" }}>
                <td>
                  <span className="st-user" style={item.id ? { paddingInlineStart: 28 } : undefined}>
                    <i>{item.id ? <Building2 size={14} /> : <Landmark size={14} />}</i>
                    <span>
                      <b>{item.name}</b>
                      <small>{item.note}</small>
                    </span>
                  </span>
                </td>
                <td>{item.files.length}</td>
                <td>{item.files.length - closed}</td>
                <td>{closed}</td>
                <td>
                  <button type="button" className="dk-btn" onClick={(event) => { event.stopPropagation(); go(item.id); }}>
                    {item.id ? tx(locale, "Open cases", "فتح القضايا") : tx(locale, "All cases", "كل القضايا")}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function TenantsScreen({ locale }: { locale: Locale }) {
  const registry = useRegistry();
  const [dialog, setDialog] = useState<{ id: string | null; returnTo: string } | null>(null);

  const open = (id: string | null) => setDialog({ id, returnTo: registry.prefs.tenantId });

  return (
    <Shell locale={locale}>
      <div className="dk-page">
        <header className="dk-head">
          <div>
            <h1>{tx(locale, "Tenants", "الجهات")}</h1>
            <p>
              {tx(
                locale,
                `${registry.platform.name} is the platform. These are its tenants.${LIVE ? "" : " A tenant has its own logo, theme, users and workflow."}`,
                `${LIVE ? registry.platform.nameAr : registry.platform.name} هي المنصة. هذه جهاتها.${LIVE ? "" : " لكل جهة شعارها وألوانها ومستخدموها ومسار عملها."}`,
              )}
            </p>
          </div>
          {LIVE ? null : (
          <div className="dk-tools">
            <button type="button" className="dk-btn solid" onClick={() => open(null)}>
              <Plus size={14} /> {tx(locale, "Create tenant", "إنشاء جهة")}
            </button>
          </div>
          )}
        </header>

        {LIVE ? <LiveTenants locale={locale} /> : (
        <div className="dk-panel dk-table-wrap">
          <table className="dk-table">
            <thead>
              <tr>
                <th>{tx(locale, "Tenant", "الجهة")}</th>
                <th>{tx(locale, "White label", "الاسم التجاري")}</th>
                <th>{tx(locale, "Language", "اللغة")}</th>
                <th>{tx(locale, "Tenant admin", "مسؤول الجهة")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {registry.tenants.length === 0 ? (
                <tr>
                  <td colSpan={5}>{tx(locale, `No tenants on ${registry.platform.name} yet.`, `لا توجد جهات على ${registry.platform.name} بعد.`)}</td>
                </tr>
              ) : null}
              {registry.tenants.map((item) => {
                const lang = item.settings.locale ?? "en";
                return (
                  <tr key={item.id} onClick={() => open(item.id)} style={{ cursor: "pointer" }}>
                    <td>
                      <span className="st-user">
                        {item.settings.logo ? <img src={item.settings.logo} alt="" className="tn-mark" /> : <i><Building2 size={14} /></i>}
                        <span>
                          <b>{item.name}</b>
                          <small>{item.code} · {item.settings.dataset === "in" ? "India" : "UAE"}</small>
                        </span>
                      </span>
                    </td>
                    <td>{item.settings.orgName}</td>
                    <td>{lang === "ar" ? "العربية" : "English"}</td>
                    <td>{item.adminEmail || "—"}</td>
                    <td>
                      <button
                        type="button"
                        className="dk-btn"
                        onClick={(event) => {
                          event.stopPropagation();
                          open(item.id);
                        }}
                      >
                        {tx(locale, "Edit", "تعديل")}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        )}
      </div>
      {dialog ? <TenantDialog key={dialog.id ?? "new"} locale={locale} tenantId={dialog.id} returnTo={dialog.returnTo} onClose={() => setDialog(null)} /> : null}
    </Shell>
  );
}
