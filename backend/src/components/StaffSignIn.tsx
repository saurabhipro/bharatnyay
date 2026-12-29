"use client";

import { Home } from "@/components/Home";
import { BRAND_AR, BRAND_LATIN } from "@/lib/brand";
import { at, DEMO, SULHE } from "@/lib/site";
import { DEMO_LOGINS, DEMO_PASSWORD } from "@/lib/demo-live";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CircleCheck, Eye, EyeOff, Globe, Languages, Lock, Mail, UserRound, X, type LucideIcon } from "lucide-react";
import { Wordmark } from "@/components/ui";
import { SEED_USERS, type User } from "@/data/masters";
import { localePath, otherLocale, swapLocale, type Locale } from "@/lib/paths";
import { isStaffRole, ROLE_LABEL, type StaffRole } from "@/lib/session";
import { deskRoleOf, errorOf, keepSession, liveForgot, liveLogin, liveLogout } from "@/lib/live-auth";
import { LIVE } from "@/lib/live-desk";

/* The demo accounts list is a test aid. It shows only when NEXT_PUBLIC_SULHE_DEMO=1 is set on purpose. */
const SHOW_DEMO = process.env.NEXT_PUBLIC_SULHE_DEMO === "1";

const STORE_KEY = "sulh-desk-v2";

type View = "signin" | "signup" | "forgot";
type Provider = "google" | "microsoft";

function tx(locale: Locale, en: string, ar: string) {
  return locale === "ar" ? ar : en;
}

function readStore(): { users?: User[] } {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY) ?? "{}");
  } catch {
    return {};
  }
}

function registryUsers(): User[] {
  const users = readStore().users;
  return users?.length ? users : SEED_USERS;
}

function deskRole(user: User): StaffRole | null {
  const role = user.role === "admin" ? "super_admin" : user.role;
  return isStaffRole(role) ? role : null;
}

const input =
  "h-12 w-full rounded-xl border border-line bg-white px-4 text-[15px] text-ink outline-none transition placeholder:text-muted/70 focus:border-palm focus:ring-4 focus:ring-palm/10";

function Field({ label, icon: Icon, aside, children }: { label: string; icon: LucideIcon; aside?: ReactNode; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-center justify-between text-sm font-medium text-heading">
        {label}
        {aside}
      </span>
      <span className="relative block">
        <Icon size={17} className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-muted" />
        {children}
      </span>
    </label>
  );
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

function MicrosoftMark() {
  return (
    <svg width="17" height="17" viewBox="0 0 21 21" aria-hidden="true">
      <rect x="1" y="1" width="9" height="9" fill="#f25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
      <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
      <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
    </svg>
  );
}

export function AuthScreen({ locale }: { locale: Locale }) {
  const router = useRouter();
  const path = usePathname();
  const [view, setView] = useState<View>("signin");
  const [requestRole, setRequestRole] = useState<Extract<StaffRole, "case_manager" | "arbitrator">>("case_manager");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [provider, setProvider] = useState<Provider | null>(null);
  const [accounts, setAccounts] = useState<User[]>(SEED_USERS);

  useEffect(() => {
    setAccounts(registryUsers());
  }, []);

  const demo = accounts.filter((user) => user.active && deskRole(user));

  const go = (next: View) => {
    setView(next);
    setError("");
    setNotice("");
  };

  const notReady = () => setError(tx(locale, "Google and Microsoft sign-in are not set up yet. Use your email and password.", "تسجيل الدخول عبر Google وMicrosoft غير مفعّل بعد. استخدم بريدك وكلمة السر."));

  const signIn = (event: FormEvent) => {
    event.preventDefault();
    return enter(email, password);
  };

  const enter = async (email: string, password: string) => {
    setError("");
    setNotice("");
    const address = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return setError(tx(locale, "Enter the email you sign in with.", "أدخل البريد الذي تسجّل به."));
    if (!password) return setError(tx(locale, "Enter your password.", "أدخل كلمة السر."));
    setBusy(true);
    const r = await liveLogin(address, password);
    const me = r.data.me as { role: string; name: string; email: string } | undefined;
    if (!r.ok || !me) {
      setBusy(false);
      if (SULHE && locale === "ar" && r.status === 401) return setError("البريد أو كلمة السر غير صحيحة.");
      return setError(errorOf(r, tx(locale, "Could not sign you in. Please try again.", "تعذّر تسجيل الدخول. حاول مرة أخرى.")));
    }
    const role = deskRoleOf(me.role);
    if (!role) {
      await liveLogout();
      setBusy(false);
      return setError(tx(locale, "This account has no workspace desk.", "هذا الحساب ليس له مكتب في مساحة العمل."));
    }
    keepSession(me, role);
    setPassword("");
    router.push(localePath(locale, "/workspace"));
  };

  const signUp = (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setNotice(tx(locale, "Accounts are created by an administrator. Ask your admin to add you under Users; you will get a link to choose your password.", "ينشئ المسؤول الحسابات. اطلب من المسؤول إضافتك في صفحة المستخدمين وستصلك رسالة لاختيار كلمة السر."));
  };

  const forgot = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (!email.includes("@")) return setError(tx(locale, "Enter the email you sign in with.", "أدخل البريد الذي تسجّل به."));
    setBusy(true);
    const r = await liveForgot(email.trim().toLowerCase());
    setBusy(false);
    if (!r.ok) return setError(errorOf(r, tx(locale, "Could not send the link. Please try again.", "تعذّر إرسال الرابط. حاول مرة أخرى.")));
    setView("signin");
    setNotice(typeof r.data.tell === "string" ? r.data.tell : tx(locale, "If this address belongs to an account, a link is on its way.", "إن كان هذا البريد لحساب فسيصلك رابط."));
  };

  const social = (
    <div className="grid gap-3 sm:grid-cols-2">
      {(["google", "microsoft"] as const).map((item) => (
        <button
          key={item}
          type="button"
          onClick={notReady}
          className="inline-flex h-12 items-center justify-center gap-3 rounded-xl border border-line bg-white text-sm font-semibold text-ink transition hover:border-heading/30 hover:bg-parchment/60 hover:shadow-sm"
        >
          {item === "google" ? <GoogleMark /> : <MicrosoftMark />}
          {item === "google" ? "Google" : "Microsoft"}
        </button>
      ))}
    </div>
  );

  const divider = (
    <div className="my-6 flex items-center gap-4 text-xs font-medium tracking-wide text-muted uppercase">
      <span className="h-px flex-1 bg-line" />
      {tx(locale, "or", "أو")}
      <span className="h-px flex-1 bg-line" />
    </div>
  );

  const alert = error ? (
    <p className="rounded-xl bg-clay/10 px-4 py-3 text-sm text-clay" role="alert">
      {error}
    </p>
  ) : null;

  const submit = (text: string) => (
    <button
      type="submit"
      disabled={busy}
      className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-palm text-[15px] font-semibold text-white shadow-[0_10px_24px_-12px_var(--palm)] transition hover:bg-palm-dark disabled:opacity-70"
    >
      {busy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : null}
      {text}
    </button>
  );

  return (
    <div className="grid min-h-dvh bg-parchment lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <aside className="relative hidden overflow-hidden bg-heading text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-[0.18]"
          style={{
            backgroundImage: "radial-gradient(circle at 20% 15%, var(--sand) 0, transparent 45%), radial-gradient(circle at 85% 80%, var(--palm) 0, transparent 50%)",
          }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-[0.07]"
          style={{ backgroundImage: "linear-gradient(45deg, #fff 1px, transparent 1px), linear-gradient(-45deg, #fff 1px, transparent 1px)", backgroundSize: "28px 28px" }}
        />
        <Home href={SULHE ? at(`/${locale}`) : localePath(locale, "/")} className="relative text-3xl text-white">
          <Wordmark />
        </Home>
        <div className="relative max-w-md">
          <h1 className="font-display text-4xl leading-tight">{tx(locale, "Resolve disputes privately, from one registry desk.", "حلّ النزاعات بخصوصية من مكتب قلم واحد.")}</h1>
          <ul className="mt-8 grid gap-4 text-[15px] text-white/80">
            {[
              tx(locale, "Notices, hearings and awards generated and tracked for every case", "إخطارات وجلسات وأحكام تُنشأ وتُتابع لكل قضية"),
              tx(locale, "Separate desks for administrators, case managers and arbitrators", "مكاتب منفصلة للمسؤولين ومديري القضايا والمحكّمين"),
              SULHE ? tx(locale, "Every amount in dirhams, every step on the record", "كل المبالغ بالدرهم وكل خطوة في السجل") : tx(locale, "Every amount in Indian rupees, every step on the record", "كل المبالغ بالروبية الهندية وكل خطوة في السجل"),
            ].map((line) => (
              <li key={line} className="flex gap-3">
                <CircleCheck size={19} className="mt-0.5 shrink-0 text-sand" />
                {line}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative max-w-md text-xs leading-relaxed text-white/55">
          {tx(
            locale,
            SULHE ? "Sulhe is a private firm. It is not a government body or a court." : "BharatNyay is an independent private ODR platform. It is not a government body or a court.",
            SULHE ? "صُلح مكتب خاص، وليس جهة حكومية أو محكمة." : "BharatNyay منصة خاصة مستقلة لتسوية النزاعات، وليست جهة حكومية أو محكمة.",
          )}
        </p>
      </aside>

      <main className="flex flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between gap-4">
          <Home href={SULHE ? at(`/${locale}`) : LIVE ? "/" : localePath(locale, "/")} className="inline-flex items-center gap-2 text-sm font-medium text-muted transition hover:text-heading">
            <ArrowLeft size={16} className="rtl:rotate-180" />
            <span className="lg:hidden">
              <Wordmark />
            </span>
            <span className="hidden lg:inline">{tx(locale, "Back to website", "العودة إلى الموقع")}</span>
          </Home>
          {LIVE && !SULHE ? null : (
          <Link href={swapLocale(path, otherLocale(locale))} className="inline-flex h-9 items-center gap-2 rounded-full border border-line bg-white px-3.5 text-sm text-heading transition hover:border-palm">
            <Languages size={15} />
            {locale === "ar" ? "English" : "العربية"}
          </Link>
          )}
        </div>

        <div className="mx-auto flex w-full max-w-[440px] flex-1 flex-col justify-center py-10">
          {view === "signin" ? (
            <>
              <h2 className="font-display text-3xl text-heading">{tx(locale, "Welcome back", "مرحباً بعودتك")}</h2>
              <p className="mt-2 text-[15px] text-muted">{tx(locale, "Sign in with your work email. Your desk follows the account.", "سجّل الدخول ببريد عملك. المكتب يتبع الحساب.")}</p>
              {notice ? (
                <p className="mt-5 flex gap-2.5 rounded-xl bg-palm/10 px-4 py-3 text-sm text-heading" role="status">
                  <CircleCheck size={18} className="mt-0.5 shrink-0 text-palm" />
                  {notice}
                </p>
              ) : null}
              {SULHE ? <div className="mt-6" /> : <><div className="mt-6">{social}</div>
              {divider}</>}
              <form className="grid gap-4" onSubmit={signIn} noValidate>
                <Field label={tx(locale, "Work email", "بريد العمل")} icon={Mail}>
                  <input className={`${input} ps-11`} type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" placeholder={SULHE ? "name@company.ae" : "name@company.in"} dir="ltr" />
                </Field>
                <Field
                  label={tx(locale, "Password", "كلمة السر")}
                  icon={Lock}
                  aside={
                    <button type="button" className="text-sm font-semibold text-palm hover:underline" onClick={() => go("forgot")}>
                      {tx(locale, "Forgot password?", "نسيت كلمة السر؟")}
                    </button>
                  }
                >
                  <input
                    className={`${input} ps-11 pe-12`}
                    type={show ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="current-password"
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    className="absolute end-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-muted hover:bg-parchment hover:text-heading"
                    aria-label={show ? tx(locale, "Hide password", "إخفاء كلمة السر") : tx(locale, "Show password", "إظهار كلمة السر")}
                    onClick={() => setShow(!show)}
                  >
                    {show ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </Field>
                {alert}
                {submit(tx(locale, "Sign in", "تسجيل الدخول"))}
              </form>
              <p className="mt-6 text-center text-sm text-muted">
                {tx(locale, "New case manager or arbitrator?", "مدير قضايا أو محكّم جديد؟")}{" "}
                <button type="button" className="font-semibold text-palm hover:underline" onClick={() => go("signup")}>
                  {tx(locale, "Request an account", "اطلب حساباً")}
                </button>
              </p>
              {DEMO ? (
                <section className="mt-6 rounded-2xl border border-line bg-white p-4 text-sm" aria-labelledby="demo-title">
                  <h3 id="demo-title" className="font-semibold text-heading">{tx(locale, "Try the demo", "جرّب العرض")}</h3>
                  <p className="mt-1 text-muted">{tx(locale, "Choose a role to sign in. All people, companies and cases are made up.", "اختر دوراً للدخول. كل الأشخاص والشركات والقضايا من نسج الخيال.")}</p>
                  <div className="mt-3 grid gap-2">
                    {DEMO_LOGINS.map((one) => (
                      <button key={one.email} type="button" disabled={busy} onClick={() => { setEmail(one.email); setPassword(DEMO_PASSWORD); void enter(one.email, DEMO_PASSWORD); }} className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2.5 text-start transition hover:border-palm hover:bg-palm/5 disabled:opacity-60">
                        <span className="min-w-0"><span className="block font-semibold text-ink">{ROLE_LABEL[one.role][locale]}</span><span className="block text-xs text-muted" dir="ltr">{one.email}</span></span>
                        <span className="shrink-0 font-semibold text-palm">{tx(locale, "Open", "دخول")}</span>
                      </button>
                    ))}
                  </div>
                  <p className="mt-3 text-xs text-muted">{tx(locale, "Password for all three:", "كلمة السر للثلاثة:")} <b className="text-ink" dir="ltr">{DEMO_PASSWORD}</b></p>
                </section>
              ) : null}
              {SHOW_DEMO ? <details className="group mt-6 rounded-2xl border border-dashed border-line bg-white/50 px-4 py-3 text-sm">
                <summary className="cursor-pointer list-none font-medium text-heading">
                  {tx(locale, "Demo accounts", "حسابات تجريبية")} <span className="text-muted">· {tx(locale, "any password works", "أي كلمة سر تعمل")}</span>
                </summary>
                <div className="mt-3 grid gap-1.5">
                  {demo.map((user) => (
                    <button
                      key={user.id}
                      type="button"
                      className="flex items-center justify-between rounded-xl px-3 py-2 text-start transition hover:bg-palm/5"
                      onClick={() => {
                        setEmail(user.email);
                        setPassword("demo1234");
                        setError("");
                      }}
                    >
                      <span className="min-w-0">
                        <span className="block font-medium text-ink">{user.name}</span>
                        <span className="block text-xs text-muted" dir="ltr">
                          {user.email}
                        </span>
                      </span>
                      <span className="shrink-0 text-xs text-muted">{ROLE_LABEL[deskRole(user) ?? "case_manager"][locale]}</span>
                    </button>
                  ))}
                </div>
              </details> : null}
            </>
          ) : null}

          {view === "signup" ? (
            <>
              <h2 className="font-display text-3xl text-heading">{tx(locale, "Create your account", "أنشئ حسابك")}</h2>
              <p className="mt-2 text-[15px] text-muted">{tx(locale, "Join as a case manager or arbitrator. An administrator approves new accounts. Super admin and tenant admin accounts are created for you.", "انضم كمدير قضايا أو محكّم. يوافق المسؤول على الحسابات الجديدة. حسابات المسؤول الأعلى ومسؤول الجهة تُنشأ لك.")}</p>
              {SULHE ? <div className="mt-6" /> : <><div className="mt-6">{social}</div>
              {divider}</>}
              <form className="grid gap-4" onSubmit={signUp} noValidate>
                <Field label={tx(locale, "Role", "الدور")} icon={UserRound}>
                  <select className={`${input} ps-11`} value={requestRole} onChange={(event) => setRequestRole(event.target.value as "case_manager" | "arbitrator")}>
                    <option value="case_manager">{ROLE_LABEL.case_manager[locale]}</option>
                    <option value="arbitrator">{ROLE_LABEL.arbitrator[locale]}</option>
                  </select>
                </Field>
                <Field label={tx(locale, "Full name", "الاسم الكامل")} icon={UserRound}>
                  <input className={`${input} ps-11`} value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" />
                </Field>
                <Field label={tx(locale, "Work email", "بريد العمل")} icon={Mail}>
                  <input className={`${input} ps-11`} type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" placeholder={SULHE ? "name@company.ae" : "name@company.in"} dir="ltr" />
                </Field>
                <Field label={tx(locale, "Password", "كلمة السر")} icon={Lock}>
                  <input
                    className={`${input} ps-11`}
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="new-password"
                    placeholder={tx(locale, "At least 8 characters", "ثمانية أحرف على الأقل")}
                  />
                </Field>
                {password ? (
                  <div className="-mt-1 flex gap-1.5" aria-hidden="true">
                    {[0, 1, 2, 3].map((step) => {
                      const score = [password.length >= 8, /[A-Z]/.test(password) && /[a-z]/.test(password), /\d/.test(password), /[^A-Za-z0-9]/.test(password)].filter(Boolean).length;
                      return <span key={step} className={`h-1 flex-1 rounded-full transition ${step < score ? (score < 2 ? "bg-clay" : score < 4 ? "bg-sand" : "bg-palm") : "bg-line"}`} />;
                    })}
                  </div>
                ) : null}
                {alert}
                {submit(tx(locale, "Request access", "طلب الانضمام"))}
              </form>
              <p className="mt-6 text-center text-sm text-muted">
                {tx(locale, "Already have an account?", "لديك حساب؟")}{" "}
                <button type="button" className="font-semibold text-palm hover:underline" onClick={() => go("signin")}>
                  {tx(locale, "Sign in", "تسجيل الدخول")}
                </button>
              </p>
            </>
          ) : null}

          {view === "forgot" ? (
            <>
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-palm/10 text-palm">
                <Lock size={22} />
              </span>
              <h2 className="mt-5 font-display text-3xl text-heading">{tx(locale, "Reset your password", "إعادة تعيين كلمة السر")}</h2>
              <p className="mt-2 text-[15px] text-muted">{tx(locale, "Enter your work email and we'll send you a link to choose a new password.", "أدخل بريد عملك وسنرسل لك رابطاً لاختيار كلمة سر جديدة.")}</p>
              <form className="mt-7 grid gap-4" onSubmit={forgot} noValidate>
                <Field label={tx(locale, "Work email", "بريد العمل")} icon={Mail}>
                  <input className={`${input} ps-11`} type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" placeholder={SULHE ? "name@company.ae" : "name@company.in"} dir="ltr" />
                </Field>
                {alert}
                {submit(tx(locale, "Send reset link", "إرسال الرابط"))}
              </form>
              <button type="button" className="mt-6 inline-flex items-center justify-center gap-2 text-sm font-semibold text-palm hover:underline" onClick={() => go("signin")}>
                <ArrowLeft size={15} className="rtl:rotate-180" /> {tx(locale, "Back to sign in", "العودة لتسجيل الدخول")}
              </button>
            </>
          ) : null}
        </div>

        <p className="flex items-center justify-center gap-2 text-xs text-muted">
          <Globe size={13} /> {tx(locale, `${BRAND_LATIN} registry · authorised staff only`, `قلم ${BRAND_AR} · للموظفين المخوّلين فقط`)}
        </p>
      </main>

      {provider ? (
        <ProviderChooser
          locale={locale}
          provider={provider}
          mode={view === "signup" ? "signup" : "signin"}
          accounts={demo}
          onClose={() => setProvider(null)}
          onPick={(user) => {
            setProvider(null);
            void user;
            notReady();
          }}
          onSignup={(fullName, address) => {
            setProvider(null);
            setName(fullName);
            setEmail(address);
            setPassword("");
            setError("");
            setNotice("");
            setView("signup");
          }}
        />
      ) : null}
    </div>
  );
}

function ProviderChooser({
  locale,
  provider,
  mode,
  accounts,
  onClose,
  onPick,
  onSignup,
}: {
  locale: Locale;
  provider: Provider;
  mode: "signin" | "signup";
  accounts: User[];
  onClose: () => void;
  onPick: (user: User) => void;
  onSignup: (name: string, email: string) => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const brand = provider === "google" ? "Google" : "Microsoft";

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="w-full max-w-[400px] overflow-hidden rounded-2xl bg-white shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <span className="inline-flex items-center gap-2.5 text-sm font-medium text-ink">
            {provider === "google" ? <GoogleMark /> : <MicrosoftMark />}
            {tx(locale, `Sign in with ${brand}`, `الدخول عبر ${brand}`)}
          </span>
          <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-parchment" aria-label={tx(locale, "Close", "إغلاق")}>
            <X size={17} />
          </button>
        </div>
        <div className="px-6 pt-6 pb-2 text-center">
          <h3 className="text-xl text-ink">{mode === "signin" ? tx(locale, "Choose an account", "اختر حساباً") : tx(locale, "Share your profile", "شارك ملفك")}</h3>
          <p className="mt-1 text-sm text-muted">
            {tx(locale, "to continue to", "للمتابعة إلى")} <span dir="ltr">{BRAND_LATIN}</span>
          </p>
        </div>
        {mode === "signin" ? (
          <ul className="px-3 py-3">
            {accounts.map((user) => (
              <li key={user.id}>
                <button type="button" onClick={() => onPick(user)} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start transition hover:bg-parchment/70">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-palm text-xs font-bold text-white">
                    {user.name
                      .split(" ")
                      .slice(0, 2)
                      .map((part) => part[0])
                      .join("")}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-ink">{user.name}</span>
                    <span className="block truncate text-xs text-muted" dir="ltr">
                      {user.email}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <form
            className="grid gap-3 px-6 py-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (name.trim() && email.includes("@")) onSignup(name.trim(), email.trim());
            }}
          >
            <input className={input} value={name} onChange={(event) => setName(event.target.value)} placeholder={tx(locale, "Full name", "الاسم الكامل")} />
            <input className={input} type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder={`you@${provider === "google" ? "gmail" : "outlook"}.com`} dir="ltr" />
            <button type="submit" className="h-11 rounded-xl bg-palm text-sm font-semibold text-white hover:bg-palm-dark">
              {tx(locale, "Continue", "متابعة")}
            </button>
          </form>
        )}
        <p className="border-t border-line bg-parchment/50 px-6 py-3 text-xs leading-relaxed text-muted">
          {tx(
            locale,
            `Demo: ${brand} sign-in is simulated. Connect a ${brand} OAuth client to use real accounts.`,
            `تجريبي: الدخول عبر ${brand} محاكاة. اربط تطبيق OAuth لاستخدام حسابات حقيقية.`,
          )}
        </p>
      </div>
    </div>
  );
}
