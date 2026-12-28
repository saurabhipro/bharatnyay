"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowDown, ArrowUp, Code, ExternalLink, Eye, Globe2, ImagePlus, Monitor, Plus, Smartphone, Tablet, Trash2 } from "lucide-react";
import { Shell } from "@/components/admin/Shell";
import { useRegistry } from "@/components/admin/store";
import { SiteBlocks } from "@/components/site-blocks";
import { SITE_BANNERS, SITE_THEMES, blankBlock, cmsId, siteTheme, writeLiveCookie, type CmsBlock, type CmsPage, type PlatformWebsite, type SiteImage } from "@/data/cms";
import type { Platform } from "@/data/platforms";
import { richHtml, sanitizeHtml } from "@/lib/rich";
import type { Locale } from "@/lib/paths";
import "@/components/public-site.css";

function tx(locale: Locale, en: string, ar: string) {
  return locale === "ar" ? ar : en;
}

function move<T>(list: T[], index: number, direction: -1 | 1) {
  const next = index + direction;
  if (next < 0 || next >= list.length) return list;
  const copy = list.slice();
  const [item] = copy.splice(index, 1);
  copy.splice(next, 0, item);
  return copy;
}

const ADD: { type: CmsBlock["type"]; en: string; ar: string }[] = [
  { type: "hero", en: "Banner headline", ar: "عنوان على لافتة" },
  { type: "banner", en: "Wide image", ar: "صورة عريضة" },
  { type: "split", en: "Image and text", ar: "صورة ونص" },
  { type: "text", en: "Rich text", ar: "نص منسق" },
  { type: "features", en: "Feature cards", ar: "بطاقات" },
  { type: "stats", en: "Key figures", ar: "أرقام" },
  { type: "steps", en: "Numbered steps", ar: "خطوات مرقّمة" },
  { type: "cta", en: "Call to action", ar: "دعوة للإجراء" },
  { type: "html", en: "Custom HTML", ar: "HTML حر" },
];

function blockName(type: CmsBlock["type"], locale: Locale) {
  const item = ADD.find((entry) => entry.type === type);
  return item ? tx(locale, item.en, item.ar) : type;
}

function cleanText(value: string) {
  return /<[a-z]/i.test(value) ? sanitizeHtml(value) : value;
}

function cleanBlock(block: CmsBlock): CmsBlock {
  if (block.type === "html") return { ...block, html: sanitizeHtml(block.html), htmlAr: sanitizeHtml(block.htmlAr) };
  if (block.type === "banner") return { ...block, caption: cleanText(block.caption), captionAr: cleanText(block.captionAr) };
  if (block.type === "features" || block.type === "steps" || block.type === "stats") {
    const titled = block.type === "stats" ? block : { ...block, title: cleanText(block.title), titleAr: cleanText(block.titleAr) };
    return {
      ...titled,
      items: block.items.map((item) => ({
        title: cleanText(item.title),
        titleAr: cleanText(item.titleAr),
        text: cleanText(item.text),
        textAr: cleanText(item.textAr),
      })),
    };
  }
  const next = { ...block };
  if ("title" in next) {
    next.title = cleanText(next.title);
    next.titleAr = cleanText(next.titleAr);
  }
  if ("body" in next) {
    next.body = cleanText(next.body);
    next.bodyAr = cleanText(next.bodyAr);
  }
  return next;
}

function Field({ label, value, arabic, onChange }: { label: string; value: string; arabic?: boolean; onChange: (value: string) => void }) {
  return (
    <label className="cms-field">
      <span>{label}</span>
      <input dir={arabic ? "rtl" : undefined} value={value ?? ""} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function RichText({ value, onChange, dir, tall }: { value: string; onChange: (value: string) => void; dir?: "rtl" | "ltr"; tall?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [source, setSource] = useState(false);
  const [linkOn, setLinkOn] = useState(false);
  const [href, setHref] = useState("https://");

  useEffect(() => {
    const node = ref.current;
    if (!node || source) return;
    if (document.activeElement === node) return;
    const next = richHtml(value);
    if (node.innerHTML !== next) node.innerHTML = next;
  }, [value, source]);

  const apply = (command: string, arg?: string) => {
    ref.current?.focus();
    document.execCommand(command, false, arg);
    onChange(ref.current?.innerHTML ?? "");
  };

  return (
    <div className={tall ? "wys tall" : "wys"}>
      <div className="wys-bar" role="toolbar" aria-label="Formatting">
        <button type="button" onMouseDown={(event) => { event.preventDefault(); apply("bold"); }}><b>B</b></button>
        <button type="button" onMouseDown={(event) => { event.preventDefault(); apply("italic"); }}><i>I</i></button>
        <button type="button" onMouseDown={(event) => { event.preventDefault(); apply("underline"); }}><u>U</u></button>
        <button type="button" onMouseDown={(event) => { event.preventDefault(); apply("formatBlock", "h2"); }}>H2</button>
        <button type="button" onMouseDown={(event) => { event.preventDefault(); apply("formatBlock", "h3"); }}>H3</button>
        <button type="button" onMouseDown={(event) => { event.preventDefault(); apply("insertUnorderedList"); }}>•</button>
        <button type="button" onMouseDown={(event) => { event.preventDefault(); apply("insertOrderedList"); }}>1.</button>
        <button type="button" onMouseDown={(event) => { event.preventDefault(); apply("formatBlock", "blockquote"); }}>&ldquo;</button>
        <button type="button" data-on={linkOn} onMouseDown={(event) => { event.preventDefault(); setLinkOn((open) => !open); }}>Link</button>
        <button type="button" onMouseDown={(event) => { event.preventDefault(); apply("removeFormat"); }}>Clear</button>
        <button type="button" data-on={source} onClick={() => setSource((open) => !open)}>{source ? "Visual" : "View HTML"}</button>
      </div>
      {linkOn && !source ? (
        <form className="wys-link" onSubmit={(event) => { event.preventDefault(); apply("createLink", href); setLinkOn(false); }}>
          <input value={href} onChange={(event) => setHref(event.target.value)} placeholder="https:// or /page" />
          <button type="submit">Add</button>
        </form>
      ) : null}
      {source ? (
        <textarea className="wys-code" dir={dir} spellCheck={false} value={value} onChange={(event) => onChange(event.target.value)} />
      ) : (
        <div
          ref={ref}
          className="wys-sheet"
          dir={dir}
          contentEditable
          role="textbox"
          aria-multiline="true"
          suppressContentEditableWarning
          onInput={() => onChange(ref.current?.innerHTML ?? "")}
          onBlur={() => onChange(sanitizeHtml(ref.current?.innerHTML ?? ""))}
        />
      )}
    </div>
  );
}

const IMAGE_LIMIT = 1_200_000;

function readImage(file: File) {
  return new Promise<string>((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("image"));
      return;
    }
    if (file.size > IMAGE_LIMIT) {
      reject(new Error("size"));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function ImageTiles({ value, allowTheme, library, onChange }: { value: string; allowTheme?: boolean; library: SiteImage[]; onChange: (value: string) => void }) {
  return (
    <div className="cms-tiles">
      {allowTheme ? <button type="button" data-on={value ? "false" : "true"} onClick={() => onChange("")}>Theme</button> : null}
      {library.map((item) => (
        <button key={item.id} type="button" data-on={value === item.src ? "true" : "false"} title={item.name} onClick={() => onChange(item.src)}>
          <img src={item.src} alt={item.name} />
        </button>
      ))}
      {SITE_BANNERS.map((item) => (
        <button key={item.src} type="button" data-on={value === item.src ? "true" : "false"} onClick={() => onChange(item.src)}>
          <img src={item.src} alt={item.en} />
        </button>
      ))}
    </div>
  );
}

const SMALL = "<!-- small heading -->";
const HEAD = "<!-- heading -->";
const TEXT = "<!-- text -->";
const BUTTON = "<!-- button -->";
const LINK = "<!-- link -->";
const CARD = "<!-- card -->";

function embed(value: string) {
  const text = value ?? "";
  if (/<[a-z/]/i.test(text)) return text;
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function tidy(value: string) {
  const text = (value ?? "").trim();
  if (!text.includes("<") || text.includes("\n")) return text;
  return text.replace(/></g, ">\n<");
}

function inner(html: string, tag: string, className?: string) {
  const cls = className ? `(?=[^>]*class=["']${className}["'])` : "";
  const match = html.match(new RegExp(`<${tag}${cls}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
  return match ? match[1].trim() : null;
}

function blockHtml(block: CmsBlock, lang: Locale) {
  const arabic = lang === "ar";
  const text = (en: string, ar: string) => embed(arabic ? ar : en);
  if (block.type === "html") return tidy(arabic ? block.htmlAr : block.html);
  if (block.type === "banner") return `<p>${text(block.caption, block.captionAr)}</p>`;
  if ("items" in block) {
    const head = "title" in block ? `<h2>${text(block.title, block.titleAr)}</h2>\n` : "";
    const cards = block.items.map((item) => `<article>\n<h3>${text(item.title, item.titleAr)}</h3>\n<section class="copy">\n${tidy(arabic ? item.textAr : item.text)}\n</section>\n</article>`).join("\n");
    return `${head}${cards}`;
  }
  const parts = [
    block.type === "hero" ? `<p class="kicker">${text(block.kicker, block.kickerAr)}</p>` : "",
    "title" in block ? `<${block.type === "hero" ? "h1" : "h2"}>${text(block.title, block.titleAr)}</${block.type === "hero" ? "h1" : "h2"}>` : "",
    "body" in block ? `<section class="copy">\n${tidy(arabic ? block.bodyAr : block.body)}\n</section>` : "",
    "button" in block ? `<a class="button" href="${(block.href || "").replace(/"/g, "&quot;")}">${text(block.button, block.buttonAr)}</a>` : "",
  ];
  return parts.filter(Boolean).join("\n");
}

function applyMarked(block: CmsBlock, lang: Locale, html: string): CmsBlock {
  const arabic = lang === "ar";
  const between = (marker: string, marks: string[]) => {
    const start = html.indexOf(marker);
    if (start < 0) return null;
    const from = start + marker.length;
    let end = html.length;
    for (const mark of marks) {
      const at = html.indexOf(mark, from);
      if (at >= 0 && at < end) end = at;
    }
    return html.slice(from, end).trim();
  };
  if (block.type === "banner") {
    const caption = between(TEXT, []) ?? html.trim();
    return arabic ? { ...block, captionAr: caption } : { ...block, caption };
  }
  if ("items" in block) {
    const chunks = html.split(CARD).map((part) => part.trim()).filter(Boolean);
    const items = (chunks.length ? chunks : [html]).map((chunk, index) => {
      const prev = block.items[index] ?? { title: "New", titleAr: "جديد", text: "", textAr: "" };
      const piece = (marker: string, marks: string[]) => {
        const start = chunk.indexOf(marker);
        if (start < 0) return null;
        const from = start + marker.length;
        let end = chunk.length;
        for (const mark of marks) {
          const at = chunk.indexOf(mark, from);
          if (at >= 0 && at < end) end = at;
        }
        return chunk.slice(from, end).trim();
      };
      const title = piece(HEAD, [TEXT, CARD]) ?? prev.title;
      const text = piece(TEXT, [CARD, HEAD]) ?? prev.text;
      return arabic ? { ...prev, titleAr: title, textAr: text } : { ...prev, title, text };
    });
    return { ...block, items };
  }
  const kicker = between(SMALL, [HEAD, TEXT, BUTTON, LINK]);
  const title = between(HEAD, [TEXT, BUTTON, LINK, SMALL]);
  const body = between(TEXT, [BUTTON, LINK, HEAD, SMALL]);
  const button = between(BUTTON, [LINK, TEXT, HEAD]);
  const href = between(LINK, [BUTTON, TEXT, HEAD]);
  if (block.type === "hero") {
    return arabic
      ? { ...block, kickerAr: kicker ?? block.kickerAr, titleAr: title ?? block.titleAr, bodyAr: body ?? block.bodyAr, buttonAr: button ?? block.buttonAr, href: href ?? block.href }
      : { ...block, kicker: kicker ?? block.kicker, title: title ?? block.title, body: body ?? block.body, button: button ?? block.button, href: href ?? block.href };
  }
  const next = { ...block };
  if ("title" in next && title !== null) {
    if (arabic) next.titleAr = title;
    else next.title = title;
  }
  if ("body" in next && body !== null) {
    if (arabic) next.bodyAr = body;
    else next.body = body;
  }
  if ("button" in next) {
    if (button !== null) {
      if (arabic) next.buttonAr = button;
      else next.button = button;
    }
    if (href !== null) next.href = href;
  }
  return next;
}

function applyBlockHtml(block: CmsBlock, lang: Locale, html: string): CmsBlock {
  const arabic = lang === "ar";
  if (block.type === "html") return arabic ? { ...block, htmlAr: html } : { ...block, html };
  if (html.includes("<!--")) return applyMarked(block, lang, html);
  if (block.type === "banner") {
    const caption = inner(html, "p") ?? html.trim();
    return arabic ? { ...block, captionAr: caption } : { ...block, caption };
  }
  const templated = /class=["'](?:kicker|copy|button)["']|<h1|<h2|<h3|<article/i.test(html);
  if (!templated) {
    if ("items" in block) {
      const prev = block.items[0] ?? { title: "New", titleAr: "جديد", text: "", textAr: "" };
      const item = arabic ? { ...prev, textAr: html } : { ...prev, text: html };
      return { ...block, items: [item, ...block.items.slice(1)] };
    }
    if (block.type === "hero") {
      return arabic
        ? { ...block, kickerAr: "", titleAr: "", bodyAr: html, buttonAr: "" }
        : { ...block, kicker: "", title: "", body: html, button: "" };
    }
    const next = { ...block };
    if ("body" in next) {
      if (arabic) next.bodyAr = html;
      else next.body = html;
    }
    if ("title" in next) {
      if (arabic) next.titleAr = "";
      else next.title = "";
    }
    if ("button" in next) {
      if (arabic) next.buttonAr = "";
      else next.button = "";
    }
    return next;
  }
  if ("items" in block) {
    const title = inner(html, "h2");
    const cards = [...html.matchAll(/<article[^>]*>([\s\S]*?)<\/article>/gi)];
    const items = cards.map((card, index) => {
      const prev = block.items[index] ?? { title: "New", titleAr: "جديد", text: "", textAr: "" };
      const cardTitle = inner(card[1], "h3") ?? prev.title;
      const cardText = inner(card[1], "section", "copy") ?? prev.text;
      return arabic ? { ...prev, titleAr: cardTitle, textAr: cardText } : { ...prev, title: cardTitle, text: cardText };
    });
    const next = { ...block, items: items.length ? items : block.items };
    if ("title" in next && title !== null) {
      if (arabic) next.titleAr = title;
      else next.title = title;
    }
    return next;
  }
  const kicker = inner(html, "p", "kicker");
  const title = inner(html, "h1") ?? inner(html, "h2");
  const body = inner(html, "section", "copy");
  const button = inner(html, "a", "button");
  const href = html.match(/<a(?=[^>]*class=["']button["'])[^>]*href=["']([^"']*)["']/i)?.[1] ?? null;
  if (block.type === "hero") {
    return arabic
      ? { ...block, kickerAr: kicker ?? block.kickerAr, titleAr: title ?? block.titleAr, bodyAr: body ?? block.bodyAr, buttonAr: button ?? block.buttonAr, href: href ?? block.href }
      : { ...block, kicker: kicker ?? block.kicker, title: title ?? block.title, body: body ?? block.body, button: button ?? block.button, href: href ?? block.href };
  }
  const next = { ...block };
  if ("title" in next && title !== null) {
    if (arabic) next.titleAr = title;
    else next.title = title;
  }
  if ("body" in next && body !== null) {
    if (arabic) next.bodyAr = body;
    else next.body = body;
  }
  if ("button" in next) {
    if (button !== null) {
      if (arabic) next.buttonAr = button;
      else next.button = button;
    }
    if (href !== null) next.href = href;
  }
  return next;
}

function HtmlEditor({ block, lang, dir, autoFocus, onChange }: { block: CmsBlock; lang: Locale; dir?: "rtl" | "ltr"; autoFocus?: boolean; onChange: (block: CmsBlock) => void }) {
  const [draft, setDraft] = useState(() => blockHtml(block, lang));
  return (
    <textarea
      className="cms-source"
      dir={dir}
      spellCheck={false}
      autoFocus={autoFocus}
      value={draft}
      onChange={(event) => {
        const next = event.target.value;
        setDraft(next);
        onChange(applyBlockHtml(block, lang, next));
      }}
    />
  );
}

function BlockFields({ locale, lang, block, onChange }: { locale: Locale; lang: Locale; block: CmsBlock; onChange: (block: CmsBlock) => void }) {
  const arabic = lang === "ar";
  const [source, setSource] = useState(false);
  const set = (patch: object) => onChange({ ...block, ...patch } as CmsBlock);
  const body = (en: string, ar: string, patch: (value: string) => object, tall?: boolean) => (
    <RichText key={`${block.id}-${lang}-${tall ? "html" : "body"}`} dir={arabic ? "rtl" : "ltr"} tall={tall} value={arabic ? ar : en} onChange={(value) => set(patch(value))} />
  );
  return (
    <div className="cms-fields">
      <div className="cms-htmlbar">
        <p className="cms-url">{tx(locale, arabic ? "Arabic copy. The page on the right is Arabic." : "English copy. The page on the right updates as you type.", arabic ? "النص العربي. الصفحة على اليسار عربية." : "النص الإنجليزي. تتحدث الصفحة أثناء الكتابة.")}</p>
        <button type="button" className="dk-btn" data-on={source} onClick={() => setSource((open) => !open)}>
          <Code size={14} /> {source ? tx(locale, "Edit fields", "تحرير الحقول") : tx(locale, "View HTML", "عرض HTML")}
        </button>
      </div>
      {source ? (
        <HtmlEditor key={`${block.id}-${lang}`} block={block} lang={lang} dir={arabic ? "rtl" : "ltr"} onChange={onChange} />
      ) : null}
      {source ? null : (
        <>
          {block.type === "hero" ? (
            <Field label={tx(locale, "Small heading", "العنوان الصغير")} arabic={arabic} value={arabic ? block.kickerAr : block.kicker} onChange={(value) => set(arabic ? { kickerAr: value } : { kicker: value })} />
          ) : null}
          {"title" in block ? (
            <Field label={tx(locale, "Heading", "العنوان")} arabic={arabic} value={arabic ? block.titleAr : block.title} onChange={(value) => set(arabic ? { titleAr: value } : { title: value })} />
          ) : null}
          {"body" in block ? body(block.body, block.bodyAr, (value) => arabic ? { bodyAr: value } : { body: value }) : null}
          {block.type === "banner" ? (
            <Field label={tx(locale, "Caption", "التعليق")} arabic={arabic} value={arabic ? block.captionAr : block.caption} onChange={(value) => set(arabic ? { captionAr: value } : { caption: value })} />
          ) : null}
          {block.type === "html" ? body(block.html, block.htmlAr, (value) => arabic ? { htmlAr: value } : { html: value }, true) : null}
          {"button" in block ? (
            <>
              <Field label={tx(locale, "Button", "الزر")} arabic={arabic} value={arabic ? block.buttonAr : block.button} onChange={(value) => set(arabic ? { buttonAr: value } : { button: value })} />
              <Field label={tx(locale, "Button link", "رابط الزر")} value={block.href} onChange={(value) => set({ href: value })} />
            </>
          ) : null}
          {"items" in block ? (
            <div className="cms-items">
              {block.items.map((item, index) => (
                <div key={`${block.id}-${index}`} className="cms-item">
                  <Field label={tx(locale, `Card ${index + 1}`, `البطاقة ${index + 1}`)} arabic={arabic} value={arabic ? item.titleAr : item.title} onChange={(value) => set({ items: block.items.map((row, rowIndex) => rowIndex === index ? { ...row, ...(arabic ? { titleAr: value } : { title: value }) } : row) })} />
                  <RichText key={`${block.id}-${index}-${lang}`} dir={arabic ? "rtl" : "ltr"} value={arabic ? item.textAr : item.text} onChange={(value) => set({ items: block.items.map((row, rowIndex) => rowIndex === index ? { ...row, ...(arabic ? { textAr: value } : { text: value }) } : row) })} />
                </div>
              ))}
              {block.items.length < 6 ? (
                <button type="button" className="dk-btn" onClick={() => set({ items: [...block.items, { title: "New", titleAr: "جديد", text: "", textAr: "" }] })}>
                  <Plus size={14} /> {tx(locale, "Add card", "إضافة بطاقة")}
                </button>
              ) : null}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

export function WebsiteStudio({ locale, platform, onClose }: { locale: Locale; platform: Platform; onClose?: () => void }) {
  const registry = useRegistry();
  const [tab, setTab] = useState<"pages" | "menu" | "theme">("pages");
  const [website, setWebsite] = useState<PlatformWebsite>(platform.website);
  const [pageId, setPageId] = useState(platform.website.pages[0]?.id ?? "");
  const [blockId, setBlockId] = useState(platform.website.pages[0]?.blocks[0]?.id ?? "");
  const [view, setView] = useState<"design" | "preview">("design");
  const [device, setDevice] = useState<"full" | "tablet" | "phone">("full");
  const [stageHtml, setStageHtml] = useState(false);
  const [copyLang, setCopyLang] = useState<Locale>(locale);
  const [imageError, setImageError] = useState("");
  const page = website.pages.find((item) => item.id === pageId) ?? website.pages[0];
  const block = page?.blocks.find((item) => item.id === blockId) ?? null;
  const theme = siteTheme(website.theme);
  const style = {
    "--p-bg": theme.bg,
    "--p-heading": theme.heading,
    "--p-accent": theme.accent,
    "--p-ink": theme.ink,
    "--p-muted": theme.muted,
    "--p-line": theme.line,
    "--p-soft": theme.soft,
  } as CSSProperties;

  const updatePage = (next: CmsPage) => setWebsite((current) => ({ ...current, pages: current.pages.map((item) => item.id === next.id ? next : item) }));

  const save = (live?: boolean) => {
    const clean: PlatformWebsite = { ...website, pages: website.pages.map((item) => ({ ...item, blocks: item.blocks.map(cleanBlock) })) };
    setWebsite(clean);
    registry.patchPlatform(platform.id, { website: clean, ...(live ? { live: true } : {}) });
    if (live) writeLiveCookie(platform.id);
  };

  const openSite = () => {
    save();
    const slug = page?.slug ? `/${page.slug}` : "";
    window.open(`/${platform.id}/${copyLang}${slug}?preview=1`, "_blank", "noopener");
  };

  const placeImage = (src: string) => {
    if (!page || !block) return;
    if (block.type === "hero" || block.type === "banner" || block.type === "split") {
      updatePage({ ...page, blocks: page.blocks.map((item) => item.id === block.id ? { ...item, image: src } as CmsBlock : item) });
      return;
    }
    const tag = `\n<img src="${src}" alt="">`;
    if (block.type === "html") {
      updatePage({ ...page, blocks: page.blocks.map((item) => item.id === block.id && item.type === "html" ? { ...item, [copyLang === "ar" ? "htmlAr" : "html"]: `${copyLang === "ar" ? item.htmlAr : item.html}${tag}` } : item) });
      return;
    }
    if ("body" in block) {
      updatePage({
        ...page,
        blocks: page.blocks.map((item) => {
          if (item.id !== block.id || !("body" in item)) return item;
          return copyLang === "ar" ? { ...item, bodyAr: `${item.bodyAr}${tag}` } : { ...item, body: `${item.body}${tag}` };
        }),
      });
    }
  };

  const uploadImage = async (list: FileList | null) => {
    const file = list?.[0];
    if (!file) return;
    setImageError("");
    try {
      const src = await readImage(file);
      const image: SiteImage = { id: cmsId(), name: file.name.replace(/\.[^.]+$/, ""), src };
      setWebsite((current) => ({ ...current, images: [...(current.images ?? []), image].slice(-12) }));
      placeImage(src);
    } catch (error) {
      setImageError(error instanceof Error && error.message === "size"
        ? tx(locale, "Use an image under 1.2 MB.", "استخدم صورة أقل من 1.2 ميغابايت.")
        : tx(locale, "Choose an image file.", "اختر ملف صورة."));
    }
  };

  const addBlock = (type: CmsBlock["type"]) => {
    if (!page) return;
    const created = blankBlock(type);
    updatePage({ ...page, blocks: [...page.blocks, created] });
    setBlockId(created.id);
    setView("design");
  };

  return (
    <Shell locale={locale}>
      <div className="dk-page cms-full">
        <header className="dk-head">
          <div>
            <h1>{platform.name}</h1>
            <p>{tx(locale, "Design the page on the left. The site on the right is the live page.", "صمّم الصفحة في أحد الجانبين. الموقع في الجانب الآخر هو الصفحة الحية.")}</p>
          </div>
          <div className="dk-tools">
            {onClose ? <button type="button" className="dk-btn" onClick={onClose}>{tx(locale, "Back", "رجوع")}</button> : null}
            {tab === "pages" ? (
              <>
                <button type="button" className="dk-btn" data-on={view === "design"} onClick={() => setView("design")}>{tx(locale, "Design", "تصميم")}</button>
                <button type="button" className="dk-btn" data-on={view === "preview"} onClick={() => setView("preview")}><Eye size={14} /> {tx(locale, "Preview", "معاينة")}</button>
              </>
            ) : null}
            <button type="button" className="dk-btn" onClick={openSite}><ExternalLink size={14} /> {tx(locale, "Open site", "فتح الموقع")}</button>
            {platform.live ? <span className="cms-live">{tx(locale, "Live demo", "العرض الحي")}</span> : (
              <button type="button" className="dk-btn" onClick={() => save(true)}>{tx(locale, "Make this the live demo", "اجعل هذا العرض الحي")}</button>
            )}
            <button type="button" className="dk-btn solid" onClick={() => save()}>{tx(locale, "Save website", "حفظ الموقع")}</button>
          </div>
        </header>
        <div className="tn-tabs" role="tablist">
          <button type="button" data-on={tab === "pages"} onClick={() => setTab("pages")}>{tx(locale, "Pages", "الصفحات")}</button>
          <button type="button" data-on={tab === "menu"} onClick={() => setTab("menu")}>{tx(locale, "Menu", "القائمة")}</button>
          <button type="button" data-on={tab === "theme"} onClick={() => setTab("theme")}><Globe2 size={14} /> {tx(locale, "Theme", "السمة")}</button>
        </div>
        {tab === "theme" ? (
          <div className="cms-themes">
            <div className="cms-pair">
              <Field label={tx(locale, "Tagline", "الشعار النصي")} value={website.tagline} onChange={(value) => setWebsite({ ...website, tagline: value })} />
              <Field arabic label={tx(locale, "Tagline, Arabic", "الشعار بالعربية")} value={website.taglineAr} onChange={(value) => setWebsite({ ...website, taglineAr: value })} />
            </div>
            <p className="cms-url">{tx(locale, "A theme changes the colours and the banner of the whole website.", "تغيّر السمة ألوان الموقع ولافتته كلها.")}</p>
            <div className="cms-theme-grid">
              {SITE_THEMES.map((item) => (
                <button key={item.id} type="button" data-on={website.theme === item.id} onClick={() => setWebsite({ ...website, theme: item.id })}>
                  <i style={{ backgroundImage: `url(${item.banner})` }} />
                  <b>{locale === "ar" ? item.ar : item.en}</b>
                </button>
              ))}
            </div>
          </div>
        ) : null}
        {tab === "menu" ? (
          <div className="cms-menu">
            {website.menu.map((id, index) => {
              const item = website.pages.find((pageItem) => pageItem.id === id);
              if (!item) return null;
              return (
                <div key={id} className="cms-menu-row">
                  <b>{item.title}</b>
                  <span>/{item.slug || ""}</span>
                  <button type="button" onClick={() => setWebsite({ ...website, menu: move(website.menu, index, -1) })}><ArrowUp size={14} /></button>
                  <button type="button" onClick={() => setWebsite({ ...website, menu: move(website.menu, index, 1) })}><ArrowDown size={14} /></button>
                  <button type="button" onClick={() => setWebsite({ ...website, menu: website.menu.filter((entry) => entry !== id) })}><Trash2 size={14} /></button>
                </div>
              );
            })}
            {website.pages.filter((item) => !website.menu.includes(item.id)).map((item) => (
              <button key={item.id} type="button" className="dk-btn" onClick={() => setWebsite({ ...website, menu: [...website.menu, item.id] })}>
                <Plus size={14} /> {item.title}
              </button>
            ))}
          </div>
        ) : null}
        {tab === "pages" && page ? (
          <div className={view === "preview" ? "cms-work is-preview" : "cms-work"}>
            {view === "design" ? (
              <>
                <aside className="cms-pages">
                  {website.pages.map((item) => (
                    <button key={item.id} type="button" data-on={item.id === page.id ? "true" : "false"} onClick={() => { setPageId(item.id); setBlockId(item.blocks[0]?.id ?? ""); }}>
                      <b>{copyLang === "ar" && item.titleAr.trim() ? item.titleAr : (item.title || tx(locale, "Home", "الرئيسية"))}</b>
                      <small>{item.slug ? `/${item.slug}` : "/"}</small>
                    </button>
                  ))}
                  <button
                    type="button"
                    className="dk-btn"
                    onClick={() => {
                      const id = cmsId();
                      const created: CmsPage = { id, slug: `page-${id.slice(0, 3)}`, title: "New page", titleAr: "صفحة جديدة", published: true, blocks: [blankBlock("text")] };
                      setWebsite((current) => ({ ...current, pages: [...current.pages, created], menu: [...current.menu, id] }));
                      setPageId(id);
                      setBlockId(created.blocks[0].id);
                    }}
                  >
                    <Plus size={14} /> {tx(locale, "New page", "صفحة جديدة")}
                  </button>
                </aside>
                <div className="cms-editor">
                  <div className="cms-lang">
                    <button type="button" data-on={copyLang === "en"} onClick={() => setCopyLang("en")}>English</button>
                    <button type="button" data-on={copyLang === "ar"} onClick={() => setCopyLang("ar")}>العربية</button>
                  </div>
                  <Field label={tx(locale, "Page name", "اسم الصفحة")} arabic={copyLang === "ar"} value={copyLang === "ar" ? page.titleAr : page.title} onChange={(value) => updatePage(copyLang === "ar" ? { ...page, titleAr: value } : { ...page, title: value })} />
                  <Field label={tx(locale, "Address", "المسار")} value={page.slug} onChange={(value) => updatePage({ ...page, slug: value.toLowerCase().replace(/[^a-z0-9-]/g, "") })} />
                  <p className="cms-url">/{platform.id}/{copyLang}{page.slug ? `/${page.slug}` : ""}</p>
                  <label className="cms-check">
                    <input type="checkbox" checked={page.published} onChange={(event) => updatePage({ ...page, published: event.target.checked })} />
                    {tx(locale, "Published", "منشورة")}
                  </label>
                  <div className="cms-library">
                    <header>
                      <b>{tx(locale, "Images", "الصور")}</b>
                      <label className="dk-btn">
                        <ImagePlus size={14} /> {tx(locale, "Upload image", "رفع صورة")}
                        <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={(event) => { void uploadImage(event.target.files); event.target.value = ""; }} />
                      </label>
                    </header>
                    <p className="cms-note">{tx(locale, "Uploaded pictures stay on this website and can be used on any page.", "تبقى الصور المرفوعة على هذا الموقع ويمكن استخدامها في أي صفحة.")}</p>
                    {imageError ? <p className="cms-note" data-bad="true">{imageError}</p> : null}
                    <ImageTiles library={website.images ?? []} allowTheme={block?.type === "hero"} value={block && "image" in block ? block.image || "" : ""} onChange={placeImage} />
                  </div>
                  <div className="cms-sections">
                    {page.blocks.map((item, index) => (
                      <div key={item.id} className="cms-section" data-on={item.id === block?.id ? "true" : "false"}>
                        <button type="button" onClick={() => setBlockId(item.id)}>{blockName(item.type, locale)}</button>
                        <button type="button" onClick={() => updatePage({ ...page, blocks: move(page.blocks, index, -1) })}><ArrowUp size={13} /></button>
                        <button type="button" onClick={() => updatePage({ ...page, blocks: move(page.blocks, index, 1) })}><ArrowDown size={13} /></button>
                        <button type="button" onClick={() => { updatePage({ ...page, blocks: page.blocks.filter((row) => row.id !== item.id) }); if (block?.id === item.id) setBlockId(""); }}><Trash2 size={13} /></button>
                      </div>
                    ))}
                  </div>
                  {block ? <BlockFields key={`${block.id}-${copyLang}`} locale={locale} lang={copyLang} block={block} onChange={(next) => updatePage({ ...page, blocks: page.blocks.map((item) => item.id === next.id ? next : item) })} /> : (
                    <p className="cms-url">{tx(locale, "Click a section on the page to edit it.", "انقر قسماً في الصفحة لتحريره.")}</p>
                  )}
                  <div className="cms-add-grid">
                    {ADD.map((item) => (
                      <button key={item.type} type="button" onClick={() => addBlock(item.type)}><Plus size={12} /> {tx(locale, item.en, item.ar)}</button>
                    ))}
                  </div>
                  {page.slug ? (
                    <button type="button" className="dk-btn" onClick={() => { setWebsite((current) => ({ ...current, pages: current.pages.filter((item) => item.id !== page.id), menu: current.menu.filter((id) => id !== page.id) })); setPageId(website.pages.find((item) => item.id !== page.id)?.id ?? ""); }}>
                      <Trash2 size={14} /> {tx(locale, "Delete page", "حذف الصفحة")}
                    </button>
                  ) : null}
                </div>
              </>
            ) : null}
            <div className="cms-stage">
              <div className="cms-stage-bar">
                <button type="button" className="dk-btn" data-on={copyLang === "en"} onClick={() => setCopyLang("en")}>EN</button>
                <button type="button" className="dk-btn" data-on={copyLang === "ar"} onClick={() => setCopyLang("ar")}>AR</button>
                <button type="button" className="dk-btn" data-on={stageHtml} onClick={() => setStageHtml((open) => !open)}>
                  <Code size={14} /> {stageHtml ? tx(locale, "Preview", "المعاينة") : tx(locale, "View HTML", "عرض HTML")}
                </button>
                <button type="button" className="dk-btn" data-on={device === "full"} onClick={() => setDevice("full")}><Monitor size={14} /></button>
                <button type="button" className="dk-btn" data-on={device === "tablet"} onClick={() => setDevice("tablet")}><Tablet size={14} /></button>
                <button type="button" className="dk-btn" data-on={device === "phone"} onClick={() => setDevice("phone")}><Smartphone size={14} /></button>
              </div>
              <div className="cms-browser">
                <div className="cms-chrome"><i /><i /><i /><span>/{platform.id}/{copyLang}{page.slug ? `/${page.slug}` : ""}{stageHtml ? " · HTML" : ""}</span></div>
                {stageHtml ? (
                  <div className="cms-stage-html">
                    <p>{block ? tx(locale, `${blockName(block.type, locale)} · type in the HTML. The page updates as you type.`, `${blockName(block.type, locale)} · اكتب في HTML. تتحدث الصفحة أثناء الكتابة.`) : tx(locale, "Click a section on the page, then edit its HTML.", "انقر قسماً في الصفحة ثم عدّل HTML.")}</p>
                    {block ? (
                      <HtmlEditor key={`${block.id}-${copyLang}`} autoFocus block={block} lang={copyLang} dir={copyLang === "ar" ? "rtl" : "ltr"} onChange={(next) => updatePage({ ...page, blocks: page.blocks.map((item) => item.id === next.id ? next : item) })} />
                    ) : null}
                  </div>
                ) : (
                <div className="cms-device" data-size={device}>
                  <div className="pub" style={style} dir={copyLang === "ar" ? "rtl" : "ltr"} lang={copyLang}>
                    <header className="pub-bar">
                      <div className="pub-brand">
                        {platform.logo ? <img src={platform.logo} alt="" /> : <span className="pub-mark">{platform.name.slice(0, 1)}</span>}
                        <span>
                          <b>{platform.name}</b>
                          <small>{copyLang === "ar" && website.taglineAr.trim() ? website.taglineAr : website.tagline}</small>
                        </span>
                      </div>
                      <nav className="pub-nav">
                        {website.menu.map((id) => website.pages.find((item) => item.id === id)).filter((item): item is CmsPage => Boolean(item?.published)).map((item) => (
                          <a key={item.id} data-on={item.id === page.id ? "true" : "false"}>{copyLang === "ar" && item.titleAr.trim() ? item.titleAr : item.title}</a>
                        ))}
                      </nav>
                    </header>
                    <SiteBlocks blocks={page.blocks} locale={copyLang} platformId={platform.id} preview banner={theme.banner} selected={view === "design" ? block?.id : undefined} onSelect={view === "design" ? setBlockId : undefined} />
                    <footer className="pub-wrap pub-foot">{platform.name}</footer>
                  </div>
                </div>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </Shell>
  );
}

export function WebsiteScreen({ locale }: { locale: Locale }) {
  const registry = useRegistry();
  return <WebsiteStudio key={registry.platform.id} locale={locale} platform={registry.platform} />;
}
