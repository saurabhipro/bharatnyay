"use client";

import { BRAND_LATIN } from "@/lib/brand";
import { SULHE } from "@/lib/site";
import { useState } from "react";
import { Check, ImageUp, Landmark, Trash2 } from "lucide-react";
import { Modal } from "@/components/admin/kit";
import { WebsiteStudio } from "@/components/admin/website";
import { Brand, Shell } from "@/components/admin/Shell";
import { THEME_META, THEMES, useRegistry } from "@/components/admin/store";
import type { Platform } from "@/data/platforms";
import type { Locale } from "@/lib/paths";
import type { ThemeKey } from "@/lib/themes";
import { LIVE } from "@/lib/live-desk";

const MAX_LOGO = 400 * 1024;

function tx(locale: Locale, en: string, ar: string) {
  return locale === "ar" ? ar : en;
}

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

function PlatformDialog({ locale, platform, onClose }: { locale: Locale; platform: Platform; onClose: () => void }) {
  const registry = useRegistry();
  const [name, setName] = useState(platform.name);
  const [nameAr, setNameAr] = useState(platform.nameAr);
  const [logo, setLogo] = useState<string | null>(platform.logo);
  const [theme, setTheme] = useState<ThemeKey>(platform.theme);
  const [error, setError] = useState("");

  const onLogo = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_LOGO) {
      setError(tx(locale, "Logo must be under 400 KB.", "يجب أن يكون الشعار أقل من 400 كيلوبايت."));
      return;
    }
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("read"));
        reader.readAsDataURL(file);
      });
      setLogo(await toPng(dataUrl));
      setError("");
    } catch {
      setError(tx(locale, "That image could not be read.", "تعذر قراءة هذه الصورة."));
    }
  };

  const save = () => {
    if (!name.trim()) {
      setError(tx(locale, "The platform needs a name.", "المنصة تحتاج إلى اسم."));
      return;
    }
    registry.patchPlatform(platform.id, { name: name.trim(), nameAr: nameAr.trim(), logo, theme });
    onClose();
  };

  return (
    <Modal
      size="xl"
      className="tn-dialog"
      title={name || platform.name}
      subtitle={tx(locale, "Platform name and logo. The public pages, menu and theme are edited in Website.", "اسم المنصة وشعارها. صفحات الموقع والقائمة والسمة تُعدَّل من الموقع.")}
      onClose={onClose}
      footer={
        <button type="button" className="dk-btn solid" onClick={save}>
          {tx(locale, "Save platform", "حفظ المنصة")}
        </button>
      }
    >
      {error ? <p className="dk-note">{error}</p> : null}
      <div className="pf-grid">
          <section className="pf-card">
            <header>
              <i><Landmark size={16} /></i>
              <div>
                <b>{tx(locale, "Platform name", "اسم المنصة")}</b>
                <small>{tx(locale, "Shown in the workspace and on the public website.", "يظهر في مساحة العمل وعلى الموقع العام.")}</small>
              </div>
            </header>
            <label className="dk-label">
              {tx(locale, "English name", "الاسم بالإنجليزية")}
              <input className="dk-field" value={name} maxLength={40} onChange={(event) => setName(event.target.value)} />
            </label>
            <label className="dk-label" style={{ display: "grid", gap: "0.35rem", marginTop: "0.7rem" }}>
              {tx(locale, "Arabic name", "الاسم بالعربية")}
              <input className="dk-field" dir="rtl" value={nameAr} maxLength={40} onChange={(event) => setNameAr(event.target.value)} />
            </label>
            <p className="dk-note">
              {platform.region === "in"
                ? tx(locale, "India launch. Tenants on this platform use INR and the India sample unless a tenant overrides it.", "إطلاق الهند. تستخدم جهات هذه المنصة الروبية والعينة الهندية ما لم تغيّر الجهة ذلك.")
                : tx(locale, "UAE launch. Tenants on this platform use AED and the UAE sample unless a tenant overrides it.", "إطلاق الإمارات. تستخدم جهات هذه المنصة الدرهم والعينة الإماراتية ما لم تغيّر الجهة ذلك.")}
            </p>
          </section>
          <section className="pf-card">
            <header>
              <i><ImageUp size={16} /></i>
              <div>
                <b>{tx(locale, "Logo and colour", "الشعار واللون")}</b>
                <small>{tx(locale, "This is the platform brand, not a bank logo.", "هذه هوية المنصة، وليست شعار بنك.")}</small>
              </div>
            </header>
            <div style={{ display: "flex", alignItems: "center", gap: "0.8rem", marginBottom: "0.8rem" }}>
              <Brand logo={logo} name={name || platform.name} size={36} />
              <label className="dk-btn">
                <ImageUp size={14} /> {tx(locale, "Upload logo", "رفع الشعار")}
                <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(event) => void onLogo(event.target.files?.[0])} />
              </label>
              {logo ? (
                <button type="button" className="dk-btn" onClick={() => setLogo(null)}>
                  <Trash2 size={14} /> {tx(locale, "Remove", "إزالة")}
                </button>
              ) : null}
            </div>
            <div className="tn-themes">
              {THEMES.filter((key) => key !== "hdfc").map((key) => (
                <button key={key} type="button" data-on={theme === key} onClick={() => setTheme(key)}>
                  <i style={{ background: THEME_META[key].accent }} />
                  {locale === "ar" ? THEME_META[key].ar : THEME_META[key].en}
                  {theme === key ? <Check size={14} /> : null}
                </button>
              ))}
            </div>
          </section>
        </div>
    </Modal>
  );
}

export function PlatformsScreen({ locale }: { locale: Locale }) {
  const registry = useRegistry();
  const [openId, setOpenId] = useState<string | null>(null);
  const [studioId, setStudioId] = useState<string | null>(null);
  const open = registry.platforms.find((item) => item.id === openId) ?? null;
  const studio = registry.platforms.find((item) => item.id === studioId) ?? null;
  if (studio) return <WebsiteStudio locale={locale} platform={studio} onClose={() => setStudioId(null)} />;

  return (
    <Shell locale={locale}>
      <div className="dk-page">
        <header className="dk-head">
          <div>
            <h1>{tx(locale, "Platforms", "المنصات")}</h1>
            <p>
              {LIVE
                ? tx(locale, `${BRAND_LATIN} is the platform. Its ${SULHE ? "clients" : "lenders"} are tenants on it.`, SULHE ? "صُلح هي المنصة، والموكلون جهات عليها." : "BharatNyay هي المنصة، والممولون جهات عليها.")
                : tx(
                    locale,
                    "BharatNyay is /bharatnyay and Sulh is /sulh. Build each website here. Only the live one opens from the front door.",
                    "بهارات نياي على /bharatnyay وصُلح على /sulh. ابنِ كل موقع هنا. الموقع الحي وحده يفتح من الباب الرئيسي.",
                  )}
            </p>
          </div>
        </header>
        <div className="dk-panel dk-table-wrap">
          <table className="dk-table">
            <thead>
              <tr>
                <th>{tx(locale, "Platform", "المنصة")}</th>
                <th>{tx(locale, "Launch", "الإطلاق")}</th>
                <th>{tx(locale, "Tenants", "الجهات")}</th>
                <th>{tx(locale, "Website", "الموقع")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {registry.platforms.map((item) => {
                const count = registry.allTenants.filter((tenant) => (tenant.platformId || "bharatnyay") === item.id).length;
                const current = registry.platform.id === item.id;
                return (
                  <tr key={item.id} onClick={() => { registry.openPlatform(item.id); setOpenId(item.id); }} style={{ cursor: "pointer" }}>
                    <td>
                      <span className="st-user">
                        {item.logo ? <img src={item.logo} alt="" className="tn-mark" /> : <i><Landmark size={14} /></i>}
                        <span>
                          <b>{item.name}</b>
                          <small>{item.nameAr}{current ? ` · ${tx(locale, "open", "مفتوحة")}` : ""}</small>
                        </span>
                      </span>
                    </td>
                    <td>{item.region === "in" ? "India · INR" : "UAE · AED"}</td>
                    <td>{count}</td>
                    <td>{item.live ? tx(locale, "Live demo", "العرض الحي") : tx(locale, "Preview only", "معاينة فقط")}</td>
                    <td>
                      <button
                        type="button"
                        className="dk-btn"
                        onClick={(event) => {
                          event.stopPropagation();
                          setStudioId(item.id);
                        }}
                      >
                        {tx(locale, "Website", "الموقع")}
                      </button>
                      <button
                        type="button"
                        className="dk-btn"
                        onClick={(event) => {
                          event.stopPropagation();
                          registry.openPlatform(item.id);
                          setOpenId(item.id);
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
      </div>
      {open ? <PlatformDialog key={open.id} locale={locale} platform={open} onClose={() => setOpenId(null)} /> : null}
    </Shell>
  );
}
