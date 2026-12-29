"use client";

import { at, DEMO, SITE_ID, SULHE } from "@/lib/site";
import { Home } from "@/components/Home";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Briefcase,
  Building2,
  Landmark,
  ChevronDown,
  Database,
  FolderLock,
  Gavel,
  Globe,
  Globe2,
  Inbox,
  Languages,
  LayoutDashboard,
  LogOut,
  MessagesSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  Scale,
  Settings,
  ShieldAlert,
  Users,
  Workflow,
} from "lucide-react";
import { adminCopy } from "@/components/admin/copy";
import { Wordmark } from "@/components/ui";
import { DocumentViewer, ImportDialog, Toast } from "@/components/admin/kit";
import { PodDialog } from "@/components/admin/pod";
import { ComposeDialog } from "@/components/admin/mail";
import { RulingDialog } from "@/components/admin/ruling";
import { ScheduleDialog } from "@/components/admin/schedule";
import { TaskDialog } from "@/components/admin/task";
import { unread } from "@/data/chat";
import { THEME_META, useRegistry } from "@/components/admin/store";
import { reached } from "@/data/registry";
import { localePath, otherLocale, swapLocale, type Locale } from "@/lib/paths";
import { BRAND, PLATFORM_BRAND } from "@/lib/brand";
import { isPlatformRole } from "@/data/tenants";
import { menusFor, ROLE_LABEL, SESSION_KEY, type NavKey } from "@/lib/session";
import { liveLogout } from "@/lib/live-auth";
import { LIVE } from "@/lib/live-desk";
import "./desk.css";

const links: { href: string; key: NavKey; icon: typeof LayoutDashboard }[] = [
  { href: "/workspace", key: "dashboard", icon: LayoutDashboard },
  { href: "/workspace/matters", key: "matters", icon: Briefcase },
  { href: "/workspace/workflow", key: "workflow", icon: Workflow },
  { href: "/workspace/hearings", key: "hearings", icon: Gavel },
  { href: "/workspace/vault", key: "vault", icon: FolderLock },
  { href: "/workspace/mail", key: "mail", icon: Inbox },
  { href: "/workspace/chat", key: "chat", icon: MessagesSquare },
  { href: "/workspace/billing", key: "billing", icon: Receipt },
  { href: "/workspace/platforms", key: "platforms", icon: Landmark },
  { href: "/workspace/website", key: "website", icon: Globe2 },
  { href: "/workspace/tenants", key: "tenants", icon: Building2 },
  { href: "/workspace/users", key: "users", icon: Users },
  { href: "/workspace/masters", key: "masters", icon: Database },
  { href: "/workspace/settings", key: "settings", icon: Settings },
];

export function Brand({ logo, name, size = 24 }: { logo: string | null; name: string; size?: number }) {
  return (
    <>
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element -- user-uploaded data URL
        <img src={logo} alt="" className="dk-brandmark" style={{ width: size, height: size }} />
      ) : (
        <i className="dk-brandmark" style={{ width: size, height: size }}>
          <Scale size={Math.round(size * 0.58)} strokeWidth={2.2} />
        </i>
      )}
      <span className="dk-label">{name === BRAND ? <Wordmark /> : name}</span>
    </>
  );
}

function initials(name: string) {
  return (
    name
      .split(/[\s@.]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "?"
  );
}

/** Live desk sections that still show sample data. */
const DEMO_SECTIONS = /\/workspace\/(mail|chat|website)(\/|$)/;

export function Shell({ locale, children }: { locale: Locale; children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const t = adminCopy(locale);
  const registry = useRegistry();
  const { prefs, savePrefs, viewer, sessionReady, cases, mail, users, chats, me, tenants, platforms, openTenant, closeTenant, openPlatform } = registry;

  useEffect(() => {
    if (sessionReady && !viewer) router.replace(localePath(locale, "/signin"));
  }, [sessionReady, viewer, locale, router]);

  const tenantLocale = viewer && !isPlatformRole(viewer.role) ? registry.tenant?.settings.locale : undefined;
  useEffect(() => {
    if (!tenantLocale || tenantLocale === locale) return;
    router.replace(swapLocale(path, tenantLocale));
  }, [tenantLocale, locale, path, router]);

  const wrapRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(Infinity);
  const [moreOpen, setMoreOpen] = useState(false);
  const topMenu = prefs.menu === "top" && Boolean(viewer);

  useEffect(() => {
    const wrap = wrapRef.current;
    const ghost = ghostRef.current;
    if (!topMenu || !wrap || !ghost) return;
    const measure = () => {
      const widths = Array.from(ghost.children, (child) => (child as HTMLElement).offsetWidth + 4);
      const room = wrap.clientWidth;
      if (widths.reduce((sum, width) => sum + width, 0) <= room) {
        setFit(Infinity);
        return;
      }
      const moreWidth = 96;
      let used = 0;
      let count = 0;
      for (const width of widths) {
        if (used + width + moreWidth > room) break;
        used += width;
        count += 1;
      }
      setFit(count);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(wrap);
    observer.observe(ghost);
    return () => observer.disconnect();
  }, [topMenu, locale]);

  useEffect(() => {
    if (!moreOpen) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !moreRef.current?.contains(event.target as Node)) setMoreOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [moreOpen]);

  const brand = registry.tenant && prefs.processId === "hdfc" ? "hdfc" : prefs.theme;
  const theme = THEME_META[brand] ?? THEME_META.navy;
  const frame = {
    "data-menu": prefs.menu,
    "data-collapsed": prefs.menu === "side" && prefs.collapsed,
    "data-light-bar": Boolean(theme.light),
    "data-brand": brand,
    style: { "--bar": theme.bar, "--accent": theme.accent, "--bar-accent": theme.barAccent } as CSSProperties,
  };

  if (!viewer) {
    return (
      <div className="dk">
        <header className="dk-bar">
          <span className="dk-logo">
            <Brand logo={null} name={PLATFORM_BRAND} />
          </span>
        </header>
        <p className="dk-wait">{locale === "ar" ? "جارٍ فتح القلم…" : "Opening the registry…"}</p>
      </div>
    );
  }

  const person = users.find((user) => user.id === viewer.userId || user.email === viewer.email);
  const nav = menusFor(viewer.role, registry.roleMenus, person?.menus);
  const visible = links.filter((link) => nav.includes(link.key));
  const counts: Partial<Record<NavKey, number>> = {
    matters: cases.length,
    hearings: cases.reduce((total, file) => total + file.hearings.filter((line) => reached(file, line.code)).length, 0),
    notices: cases.reduce((total, file) => total + file.notices.filter((line) => reached(file, line.code)).length, 0),
    awards: cases.filter((file) => file.milestone === "award").length,
    vault: cases.filter((file) => file.locked).length,
    mail: mail.filter((message) => message.folder === "inbox" && !message.read).length,
    chat: chats.filter((thread) => unread(thread, me) > 0).length,
    billing: cases.reduce((total, file) => total + file.charges.filter((charge) => charge.status === "unbilled").length, 0),
    users: users.length,
  };
  const current = links
    .filter((link) => {
      const full = localePath(locale, link.href);
      return path === full || path.startsWith(`${full}/`);
    })
    .sort((a, b) => b.href.length - a.href.length)[0];
  const allowed = !current || nav.includes(current.key);
  const next = otherLocale(locale);
  const role = ROLE_LABEL[viewer.role][locale];
  const overflow = topMenu ? visible.slice(fit) : [];
  const overflowCount = overflow.reduce((sum, link) => sum + (link.key === "mail" || link.key === "chat" ? (counts[link.key] ?? 0) : 0), 0);
  const renderLink = (link: (typeof links)[number], order: number, onPick?: () => void) => {
    const full = localePath(locale, link.href);
    const count = counts[link.key];
    return (
      <Link
        key={link.href}
        href={full}
        onClick={onPick}
        data-active={current?.key === link.key ? "true" : "false"}
        title={count !== undefined ? `${t[link.key]} · ${count}` : t[link.key]}
        style={{ "--i": order } as CSSProperties}
      >
        <link.icon size={15} />
        <span className="dk-label">{t[link.key]}</span>
        {count ? (
          <em key={count} className="dk-count" data-hot={link.key === "mail" || link.key === "chat"}>
            {count > 999 ? "999+" : count}
          </em>
        ) : null}
      </Link>
    );
  };

  return (
    <div className="dk" {...frame}>
      <header className="dk-bar">
        <Link href={localePath(locale, "/workspace")} className="dk-logo" title={LIVE ? registry.platform.name : prefs.orgName}>
          {/* on real data the platform keeps its name; the open tenant is named in the list beside it */}
          <Brand logo={LIVE ? registry.platform.logo : prefs.logo} name={LIVE ? registry.platform.name : prefs.orgName} />
        </Link>
        {isPlatformRole(viewer.role) ? (
          <div className="dk-switch">
            <label>
              <span>{locale === "ar" ? "المنصة" : "Platform"}</span>
              <select
                value={prefs.platformId || SITE_ID}
                aria-label={locale === "ar" ? "المنصة" : "Platform"}
                onChange={(event) => openPlatform(event.target.value)}
              >
                {platforms.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
            </label>
            <label>
              <span>{locale === "ar" ? "الجهة" : "Tenant"}</span>
              <select
                value={tenants.some((item) => item.id === prefs.tenantId) ? prefs.tenantId : ""}
                aria-label={locale === "ar" ? "الجهة" : "Tenant"}
                onChange={(event) => (event.target.value ? openTenant(event.target.value) : closeTenant())}
              >
                <option value="">{LIVE ? (locale === "ar" ? `كل الجهات (${tenants.length})` : `All tenants (${tenants.length})`) : locale === "ar" ? "كل الجهات" : "All tenants"}</option>
                {tenants.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
            </label>
          </div>
        ) : null}
        <div className="dk-navwrap" ref={wrapRef}>
          <nav className="dk-nav">
            {(topMenu ? visible.slice(0, fit) : visible).map((link, order) => renderLink(link, order))}
          </nav>
          {topMenu && fit < visible.length ? (
            <div className="dk-more" ref={moreRef}>
              <button
                type="button"
                data-active={overflow.some((link) => link.key === current?.key) ? "true" : "false"}
                aria-expanded={moreOpen}
                onClick={() => setMoreOpen((open) => !open)}
              >
                <span>{locale === "ar" ? "المزيد" : "More"}</span>
                {overflowCount ? <em className="dk-count">{overflowCount > 999 ? "999+" : overflowCount}</em> : null}
                <ChevronDown size={14} />
              </button>
              {moreOpen ? (
                <div className="dk-more-menu" role="menu">
                  {overflow.map((link, order) => renderLink(link, order, () => setMoreOpen(false)))}
                </div>
              ) : null}
            </div>
          ) : null}
          {topMenu ? (
            <div className="dk-nav dk-ghost" ref={ghostRef} aria-hidden="true">
              {visible.map((link) => (
                <a key={link.href}>
                  <link.icon size={15} />
                  <span className="dk-label">{t[link.key]}</span>
                  {counts[link.key] ? <em className="dk-count">{counts[link.key]}</em> : null}
                </a>
              ))}
            </div>
          ) : null}
        </div>
        {LIVE ? null : <i className="dk-mark" aria-hidden />}
        <div className="dk-user">
          {LIVE && !SULHE ? null : (
          <button
            type="button"
            className="dk-lang"
            title={t.switchLanguage}
            lang={next}
            onClick={() => {
              if (!LIVE && registry.tenant) savePrefs({ locale: next });
              else router.push(swapLocale(path, next));
            }}
          >
            <Languages size={15} />
            <span className="dk-label">{next === "ar" ? "العربية" : "English"}</span>
          </button>
          )}
          <Home href={SULHE ? at(`/${locale}`) : LIVE ? "/" : `/${platforms.find((item) => item.live)?.id || "bharatnyay"}/${locale}`} className="dk-icon" title={t.site} aria-label={t.site}>
            <Globe size={15} />
          </Home>
          {!isPlatformRole(viewer.role) && registry.tenant ? <span className="dk-tenant">{registry.tenant.name}</span> : null}
          <span className="dk-me" title={`${viewer.name} · ${role}\n${viewer.email}`}>
            <i data-role={viewer.role}>{initials(viewer.name)}</i>
            <span className="dk-label">
              <b>{viewer.name}</b>
              <small>{role}</small>
            </span>
          </span>
          <button
            type="button"
            className="dk-icon"
            title={t.signOut}
            aria-label={t.signOut}
            onClick={async () => {
              await liveLogout();
              sessionStorage.removeItem(SESSION_KEY);
              window.location.assign(at(localePath(locale, "/signin")));
            }}
          >
            <LogOut size={15} />
          </button>
          {prefs.menu === "side" ? (
            <button
              type="button"
              className="dk-icon dk-collapse"
              title={prefs.collapsed ? t.expand : t.collapse}
              aria-label={prefs.collapsed ? t.expand : t.collapse}
              onClick={() => savePrefs({ collapsed: !prefs.collapsed })}
            >
              {prefs.collapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
            </button>
          ) : null}
        </div>
      </header>
      <main className="dk-main" key={path}>
        {allowed && DEMO && !DEMO_SECTIONS.test(path) ? (
          <p className="dk-demo" role="note">
            <b>{locale === "ar" ? "تجريبي" : "Demo"}</b>
            {locale === "ar" ? "كل الأشخاص والشركات والقضايا هنا من نسج الخيال. تُعاد البيانات إلى أصلها كل ليلة." : "All people, companies and cases here are made up. The data goes back to the start every night."}
          </p>
        ) : null}
        {allowed && LIVE && DEMO_SECTIONS.test(path) ? (
          <p className="dk-demo" role="note">
            <b>{locale === "ar" ? "تجريبي" : "Demo"}</b>
            {locale === "ar"
              ? "هذا القسم غير موصول بالسجل بعد. البيانات هنا عينة، ولا يُحفظ أي تغيير."
              : "This section is not connected to the live registry yet. The items here are sample data and nothing you change is saved."}
          </p>
        ) : null}
        {allowed ? (
          children
        ) : (
          <div className="dk-page">
            <div className="dk-denied">
              <ShieldAlert size={28} />
              <h1>{locale === "ar" ? "لا تملك صلاحية لهذه الصفحة" : "This page is not part of your desk"}</h1>
              <p>
                {locale === "ar"
                  ? `أنت مسجّل بصفة ${role}. اطلب من المسؤول تعديل صلاحياتك إذا احتجت إليها.`
                  : `You are signed in as ${role.toLowerCase()}. Ask an administrator if you need access.`}
              </p>
              <Link href={localePath(locale, "/workspace")} className="dk-btn solid">
                {t.dashboard}
              </Link>
            </div>
          </div>
        )}
      </main>
      <Overlays />
    </div>
  );
}

function Overlays() {
  const registry = useRegistry();
  return (
    <>
      {registry.importing ? <ImportDialog /> : null}
      {registry.podding ? <PodDialog /> : null}
      {registry.doc ? <DocumentViewer key={JSON.stringify(registry.doc)} /> : null}
      {registry.compose ? <ComposeDialog key={JSON.stringify(registry.compose)} /> : null}
      {registry.ruling ? <RulingDialog key={registry.ruling.caseId} /> : null}
      {registry.booking ? <ScheduleDialog key={`${registry.booking.caseId}-${registry.booking.code}`} /> : null}
      {registry.tasking ? <TaskDialog key={`${registry.tasking.caseId}-${registry.tasking.due}`} /> : null}
      <Toast />
    </>
  );
}
