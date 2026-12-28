"use client";

import { useState, type CSSProperties } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Banknote, Check, Database, ImageUp, Languages, LayoutPanelLeft, Palette, Settings, Trash2, Type } from "lucide-react";
import { MailSettings } from "@/components/admin/mail-settings";
import { Brand, Shell } from "@/components/admin/Shell";
import { THEME_META, THEMES, useRegistry } from "@/components/admin/store";
import { BRAND } from "@/lib/brand";
import { LIVE } from "@/lib/live-desk";
import { CURRENCIES, money, type CurrencyCode } from "@/lib/currency";
import type { DatasetKey } from "@/data/registry";
import { swapLocale, type Locale } from "@/lib/paths";
import { ARABIC_FONTS, FONTS, type ArabicFontKey, type FontKey } from "@/lib/themes";

const MAX_LOGO = 400 * 1024;

/** pdf-lib only embeds PNG and JPEG, so every logo is rasterised once on upload. */
function toPng(dataUrl: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const scale = Math.min(1, 512 / Math.max(image.naturalWidth || 512, image.naturalHeight || 512));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round((image.naturalWidth || 512) * scale));
      canvas.height = Math.max(1, Math.round((image.naturalHeight || 512) * scale));
      canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/png"));
    };
    image.onerror = reject;
    image.src = dataUrl;
  });
}

function tx(locale: Locale, en: string, ar: string) {
  return locale === "ar" ? ar : en;
}

export function BrandingCard({
  locale,
  orgName,
  logo,
  onOrgName,
  onLogo,
}: {
  locale: Locale;
  orgName: string;
  logo: string | null;
  onOrgName: (name: string) => void;
  onLogo: (logo: string | null) => void;
}) {
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");

  const load = (file: File) => {
    setError("");
    if (!/^image\/(png|jpeg|svg\+xml|webp)$/.test(file.type)) {
      setError(tx(locale, "Use a PNG, JPG, SVG or WebP image.", "استخدم صورة PNG أو JPG أو SVG أو WebP."));
      return;
    }
    if (file.size > MAX_LOGO) {
      setError(tx(locale, "Keep the logo under 400 KB.", "يجب ألا يتجاوز الشعار 400 كيلوبايت."));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result);
      const done = (value: string) => onLogo(value);
      if (/^data:image\/(png|jpeg)/.test(raw)) done(raw);
      else toPng(raw).then(done, () => setError(tx(locale, "This image could not be read.", "تعذّرت قراءة هذه الصورة.")));
    };
    reader.readAsDataURL(file);
  };

  return (
    <section className="pf-card pf-wide">
      <header>
        <i>
          <ImageUp size={16} />
        </i>
        <div>
          <b>{tx(locale, "Branding", "الهوية")}</b>
          <small>{tx(locale, "Your organisation name and logo appear in the menu and on every generated PDF.", "يظهر اسم المؤسسة وشعارها في القائمة وعلى كل ملف PDF.")}</small>
        </div>
      </header>
      <div className="pf-body pf-brand">
        <div>
          <label className="st-field">
            <span>{tx(locale, "Organisation name", "اسم المؤسسة")}</span>
            <input value={orgName} maxLength={40} onChange={(event) => onOrgName(event.target.value)} />
          </label>
          <label
            className="pf-drop"
            data-drag={dragging}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              const file = event.dataTransfer.files[0];
              if (file) load(file);
            }}
          >
            <input
              type="file"
              accept="image/png,image/jpeg,image/svg+xml,image/webp"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) load(file);
                event.target.value = "";
              }}
            />
            <ImageUp size={24} />
            <strong>{logo ? tx(locale, "Replace logo", "استبدال الشعار") : tx(locale, "Upload logo", "رفع الشعار")}</strong>
            <small>
              {tx(
                locale,
                "Drop a PNG, JPG, SVG or WebP. It is used in the menu and on every PDF. Max 400 KB.",
                "أفلت صورة PNG أو JPG أو SVG أو WebP. تُستخدم في القائمة وعلى كل ملف PDF. الحد 400 كيلوبايت.",
              )}
            </small>
          </label>
          {error ? <p className="im-error">{error}</p> : null}
          {logo ? (
            <button type="button" className="dk-btn danger" style={{ marginTop: "0.6rem" }} onClick={() => onLogo(null)}>
              <Trash2 size={14} /> {tx(locale, "Remove logo", "إزالة الشعار")}
            </button>
          ) : null}
        </div>
        <div className="pf-preview">
          <span className="st-hint">{tx(locale, "Menu", "القائمة")}</span>
          <div className="pf-preview-bar">
            <Brand logo={logo} name={orgName || BRAND} size={28} />
          </div>
          <span className="st-hint">{tx(locale, "Document header", "ترويسة المستند")}</span>
          <div className="pf-preview-doc">
            {/* eslint-disable-next-line @next/next/no-img-element -- user-uploaded data URL */}
            {logo ? <img src={logo} alt="" /> : <Brand logo={null} name="" size={30} />}
            <div>
              {orgName || BRAND}
              <small>Online Dispute Resolution Registry</small>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function SettingsBoard({
  locale,
  language,
  menu,
  collapsed,
  dataset,
  currency,
  fonts,
  theme,
  orgName,
  logo,
  brand = true,
  branding = brand,
  sampleDetail,
  onLanguage,
  onMenu,
  onCollapsed,
  onDataset,
  onCurrency,
  onFonts,
  onTheme,
  onOrgName,
  onLogo,
}: {
  locale: Locale;
  language: Locale;
  menu: "top" | "side";
  collapsed: boolean;
  dataset: DatasetKey;
  currency: CurrencyCode;
  fonts: { ui: FontKey; ar: ArabicFontKey };
  theme: (typeof THEMES)[number];
  orgName: string;
  logo: string | null;
  brand?: boolean;
  branding?: boolean;
  sampleDetail: string;
  onLanguage: (locale: Locale) => void;
  onMenu: (menu: "top" | "side") => void;
  onCollapsed: (collapsed: boolean) => void;
  onDataset: (dataset: DatasetKey) => void;
  onCurrency: (currency: CurrencyCode) => void;
  onFonts: (fonts: { ui: FontKey; ar: ArabicFontKey }) => void;
  onTheme: (theme: (typeof THEMES)[number]) => void;
  onOrgName: (name: string) => void;
  onLogo: (logo: string | null) => void;
}) {
  return (
    <>
      {LIVE ? null : (
      <section className="pf-card">
        <header>
          <i>
            <Languages size={16} />
          </i>
          <div>
            <b>{tx(locale, "Language", "اللغة")}</b>
            <small>{tx(locale, "Arabic switches the whole workspace to right-to-left.", "العربية تحوّل مساحة العمل بالكامل من اليمين إلى اليسار.")}</small>
          </div>
        </header>
        <div className="pf-body">
          <div className="pf-options">
            {(
              [
                ["en", "English", "Left to right"],
                ["ar", "العربية", "من اليمين إلى اليسار"],
              ] as const
            ).map(([code, label, hint]) => (
              <button key={code} type="button" className="pf-option pf-lang" data-on={language === code} lang={code} onClick={() => onLanguage(code)}>
                {language === code ? <Check size={16} className="pf-tick" /> : null}
                <b>{label}</b>
                <small>{hint}</small>
              </button>
            ))}
          </div>
        </div>
      </section>
      )}

      <section className="pf-card">
        <header>
          <i>
            <LayoutPanelLeft size={16} />
          </i>
          <div>
            <b>{tx(locale, "Menu position", "موضع القائمة")}</b>
            <small>{tx(locale, "Keep the menu across the top or dock it to the side.", "اجعل القائمة في الأعلى أو ثبّتها على الجانب.")}</small>
          </div>
        </header>
        <div className="pf-body">
          <div className="pf-options">
            {(
              [
                ["top", tx(locale, "Top bar", "شريط علوي")],
                ["side", tx(locale, "Left sidebar", "قائمة جانبية")],
              ] as const
            ).map(([kind, label]) => (
              <button key={kind} type="button" className="pf-option" data-on={menu === kind} onClick={() => onMenu(kind)}>
                {menu === kind ? <Check size={16} className="pf-tick" /> : null}
                <span className="pf-layout" data-kind={kind}>
                  <span />
                  <span>
                    <i />
                    <i />
                    <i />
                  </span>
                </span>
                {label}
              </button>
            ))}
          </div>
          {menu === "side" ? (
            <div className="pf-row">
              <div>
                {tx(locale, "Compact sidebar", "قائمة مضغوطة")}
                <small>{tx(locale, "Show icons only. Hover an icon to see its name.", "إظهار الأيقونات فقط. مرّر المؤشر لرؤية الاسم.")}</small>
              </div>
              <button type="button" className="st-switch" data-on={collapsed} aria-pressed={collapsed} aria-label={tx(locale, "Compact sidebar", "قائمة مضغوطة")} onClick={() => onCollapsed(!collapsed)}>
                <span />
              </button>
            </div>
          ) : null}
        </div>
      </section>

      {LIVE ? null : (
      <section className="pf-card">
        <header>
          <i>
            <Database size={16} />
          </i>
          <div>
            <b>{tx(locale, "Sample data", "البيانات التجريبية")}</b>
            <small>{sampleDetail}</small>
          </div>
        </header>
        <div className="pf-body">
          <div className="pf-options">
            {(
              [
                ["uae", "UAE", tx(locale, "Dubai, Abu Dhabi and the Northern Emirates, in AED.", "دبي وأبوظبي والإمارات الشمالية، بالدرهم.")],
                ["in", "India", tx(locale, "Mumbai, Delhi and the south, in INR.", "مومباي ودلهي والجنوب، بالروبية.")],
              ] as [DatasetKey, string, string][]
            ).map(([key, title, detail]) => (
              <button key={key} type="button" className="pf-option pf-currency" data-on={dataset === key} onClick={() => onDataset(key)}>
                {dataset === key ? <Check size={16} className="pf-tick" /> : null}
                <strong>{title}</strong>
                <span>{detail}</span>
              </button>
            ))}
          </div>
        </div>
      </section>
      )}

      {LIVE ? null : (
      <section className="pf-card">
        <header>
          <i>
            <Banknote size={16} />
          </i>
          <div>
            <b>{tx(locale, "Currency", "العملة")}</b>
            <small>
              {tx(
                locale,
                "Used for every amount, invoice, notice and award. Amounts are relabelled, not converted.",
                "تُستخدم لكل المبالغ والفواتير والإخطارات والأحكام. تتغير التسمية دون تحويل المبالغ.",
              )}
            </small>
          </div>
        </header>
        <div className="pf-body">
          <div className="pf-options">
            {(Object.keys(CURRENCIES) as CurrencyCode[]).map((code) => (
              <button key={code} type="button" className="pf-option pf-currency" data-on={currency === code} onClick={() => onCurrency(code)}>
                {currency === code ? <Check size={16} className="pf-tick" /> : null}
                <strong>{code}</strong>
                <span>{CURRENCIES[code][locale]}</span>
                <small>{money(142500, code)}</small>
              </button>
            ))}
          </div>
        </div>
      </section>
      )}

      <section className="pf-card pf-wide">
        <header>
          <i>
            <Type size={16} />
          </i>
          <div>
            <b>{tx(locale, "Fonts", "الخطوط")}</b>
            <small>
              {tx(
                locale,
                "Applies to the workspace and the public website. Serif fonts also switch PDFs to a serif typeface.",
                "تُطبَّق على مساحة العمل والموقع العام. الخطوط المذيّلة تحوّل ملفات PDF إلى خط مذيّل أيضاً.",
              )}
            </small>
          </div>
        </header>
        <div className="pf-body">
          <span className="st-hint">{tx(locale, "English text", "النص الإنجليزي")}</span>
          <div className="pf-options pf-fonts">
            {(Object.keys(FONTS) as FontKey[]).map((key) => (
              <button key={key} type="button" className="pf-option pf-font" data-on={fonts.ui === key} onClick={() => onFonts({ ...fonts, ui: key })}>
                {fonts.ui === key ? <Check size={16} className="pf-tick" /> : null}
                <span style={{ fontFamily: FONTS[key].css }}>Aa</span>
                <b style={{ fontFamily: FONTS[key].css }}>{FONTS[key].label}</b>
                <small style={{ fontFamily: FONTS[key].css }}>Case BN/2026/0001 · {money(142500, currency)}</small>
              </button>
            ))}
          </div>
          <span className="st-hint" style={{ marginTop: "0.8rem" }}>
            {tx(locale, "Arabic text", "النص العربي")}
          </span>
          <div className="pf-options pf-fonts">
            {(Object.keys(ARABIC_FONTS) as ArabicFontKey[]).map((key) => (
              <button key={key} type="button" className="pf-option pf-font" data-on={fonts.ar === key} onClick={() => onFonts({ ...fonts, ar: key })}>
                {fonts.ar === key ? <Check size={16} className="pf-tick" /> : null}
                <span lang="ar" style={{ fontFamily: ARABIC_FONTS[key].css }}>
                  أبجد
                </span>
                <b>{ARABIC_FONTS[key].label}</b>
                <small lang="ar" style={{ fontFamily: ARABIC_FONTS[key].css }}>
                  تسوية النزاعات عبر الإنترنت
                </small>
              </button>
            ))}
          </div>
        </div>
      </section>

      {brand ? (
        <>
          <section className="pf-card pf-wide">
            <header>
              <i>
                <Palette size={16} />
              </i>
              <div>
                <b>{tx(locale, "Colour theme", "سمة الألوان")}</b>
                <small>
                  {tx(
                    locale,
                    "Sets the menu colour and accent in the workspace, and the matching palette on the public website.",
                    "تحدد لون القائمة واللون المميز في مساحة العمل، واللوحة المطابقة في الموقع العام.",
                  )}
                </small>
              </div>
            </header>
            <div className="pf-body">
              <div className="pf-options">
                {THEMES.map((key) => {
                  const meta = THEME_META[key];
                  return (
                    <button key={key} type="button" className="pf-option" data-on={theme === key} onClick={() => onTheme(key)}>
                      {theme === key ? <Check size={16} className="pf-tick" /> : null}
                      <span className="pf-swatch" style={{ "--sw-bar": meta.bar, "--sw-accent": meta.accent } as CSSProperties}>
                        <span />
                        <span>
                          <u style={{ height: 14 }} />
                          <u style={{ height: 24, opacity: 0.7 }} />
                          <u style={{ height: 18, opacity: 0.45 }} />
                          <em />
                        </span>
                      </span>
                      {locale === "ar" ? meta.ar : meta.en}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

        </>
      ) : null}
      {branding ? <BrandingCard locale={locale} orgName={orgName} logo={logo} onOrgName={onOrgName} onLogo={onLogo} /> : null}
    </>
  );
}

export function SettingsScreen({ locale }: { locale: Locale }) {
  const { prefs, savePrefs, notify, can, loadSample, tenant } = useRegistry();
  const admin = can("brand");
  const path = usePathname();
  const router = useRouter();

  return (
    <Shell locale={locale}>
      <div className="dk-page">
        <div className="dv-title" style={{ marginBottom: "0.85rem" }}>
          <span className="dv-icon">
            <Settings size={16} />
          </span>
          <div>
            <h1>{tx(locale, "Settings", "الإعدادات")}</h1>
            <p>
              {tenant
                ? tx(
                    locale,
                    `Settings for ${tenant.name}. Language, menu, sample data, currency, fonts and theme stay with this tenant. The tenant admin sees this same page after they sign in.`,
                    `إعدادات ${tenant.name}. اللغة والقائمة والبيانات التجريبية والعملة والخطوط والألوان تبقى لهذه الجهة. يرى مسؤول الجهة هذه الصفحة نفسها بعد تسجيل الدخول.`,
                  )
                : tx(
                    locale,
                    `Look of ${prefs.orgName}. Name, logo and colour belong to this platform. Open a tenant when the change should stay with one bank.`,
                    `مظهر ${prefs.orgName}. الاسم والشعار واللون لهذه المنصة. افتح جهة إذا كان التغيير لبنك واحد.`,
                  )}
            </p>
          </div>
        </div>

        <div className="pf-grid">
          <SettingsBoard
            locale={locale}
            language={locale}
            menu={prefs.menu}
            collapsed={prefs.collapsed}
            dataset={prefs.dataset}
            currency={prefs.currency}
            fonts={prefs.fonts}
            theme={prefs.theme}
            orgName={prefs.orgName}
            logo={prefs.logo}
            brand={admin}
            sampleDetail={
              tenant
                ? tx(locale, "Replaces this tenant's sample cases. Other tenants stay as they are. Currency switches with the set.", "يستبدل القضايا التجريبية لهذه الجهة. تبقى الجهات الأخرى كما هي. وتتبدل العملة مع المجموعة.")
                : tx(locale, "Reloads the 16 demo cases, staff, places and inbox. Your own edits to those records are replaced. Currency switches with the set.", "يعيد تحميل القضايا الست عشرة والموظفين والأماكن والبريد. تُستبدل تعديلاتك على هذه السجلات. وتتبدل العملة مع المجموعة.")
            }
            onLanguage={(code) => {
              if (locale === code) return;
              if (tenant) savePrefs({ locale: code });
              else router.push(swapLocale(path, code));
            }}
            onMenu={(kind) => savePrefs({ menu: kind })}
            onCollapsed={(value) => savePrefs({ collapsed: value })}
            onDataset={(key) => {
              if (prefs.dataset === key) return;
              const title = key === "in" ? "India" : "UAE";
              const ask = tenant
                ? tx(locale, `Replace ${tenant.name}'s cases with the ${title} sample?`, `استبدال قضايا ${tenant.name} بعينة ${title}؟`)
                : tx(locale, `Replace the current cases with the ${title} sample?`, `استبدال القضايا الحالية بعينة ${title}؟`);
              if (!window.confirm(ask)) return;
              loadSample(key);
            }}
            onCurrency={(code) => savePrefs({ currency: code })}
            onFonts={(next) => savePrefs({ fonts: next })}
            onTheme={(key) => savePrefs({ theme: key })}
            onOrgName={(name) => savePrefs({ orgName: name })}
            onLogo={(next) => {
              savePrefs({ logo: next });
              if (next) notify(tx(locale, "Logo updated. It now appears in the menu and on every PDF.", "تم تحديث الشعار. يظهر الآن في القائمة وعلى كل ملف PDF."));
            }}
          />
          {admin ? <MailSettings locale={locale} /> : null}
        </div>
      </div>
    </Shell>
  );
}
