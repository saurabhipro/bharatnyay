import type { ReactNode } from "react";
import Link from "next/link";
import { richHtml } from "@/lib/rich";
import type { CmsBlock, CmsPage } from "@/data/cms";
import type { Locale } from "@/lib/paths";

function line(locale: Locale, en: string, ar: string) {
  return locale === "ar" && ar.trim() ? ar : en;
}

export function pageHref(platformId: string, locale: Locale, page: Pick<CmsPage, "slug">, preview: boolean) {
  const path = page.slug ? `/${platformId}/${locale}/${page.slug}` : `/${platformId}/${locale}`;
  return preview ? `${path}?preview=1` : path;
}

function Rich({ value, className }: { value: string; className?: string }) {
  const html = richHtml(value);
  if (!html) return null;
  return <div className={className ? `pub-rich ${className}` : "pub-rich"} dangerouslySetInnerHTML={{ __html: html }} />;
}

function Frame({
  id,
  label,
  selected,
  onSelect,
  children,
}: {
  id: string;
  label: string;
  selected?: string;
  onSelect?: (id: string) => void;
  children: ReactNode;
}) {
  if (!onSelect) return children;
  return (
    <div data-block={id} data-label={label} data-on={selected === id ? "true" : "false"} onClick={() => onSelect(id)}>
      {children}
    </div>
  );
}

export function SiteBlocks({
  blocks,
  locale,
  platformId,
  preview,
  banner,
  selected,
  onSelect,
}: {
  blocks: CmsBlock[];
  locale: Locale;
  platformId: string;
  preview: boolean;
  banner: string;
  selected?: string;
  onSelect?: (id: string) => void;
}) {
  return (
    <>
      {blocks.map((block) => {
        const frame = (label: string, node: ReactNode) => (
          <Frame key={block.id} id={block.id} label={label} selected={selected} onSelect={onSelect}>{node}</Frame>
        );
        if (block.type === "hero") {
          const href = block.href.startsWith("/") ? block.href : pageHref(platformId, locale, { slug: block.href }, preview);
          const image = block.image || banner;
          const solid = !image || image.includes("/desk/");
          return frame("Banner", (
            <section
              className={solid ? "pub-hero is-solid" : "pub-hero"}
              style={{ backgroundImage: solid
                ? "linear-gradient(115deg, color-mix(in srgb, var(--p-heading) 92%, black), color-mix(in srgb, var(--p-heading) 55%, var(--p-accent)) 58%, var(--p-accent))"
                : `linear-gradient(100deg, color-mix(in srgb, var(--p-bg) 86%, transparent) 0%, color-mix(in srgb, var(--p-bg) 18%, transparent) 62%), url(${image})` }}
            >
              <div className="pub-wrap">
                {line(locale, block.kicker, block.kickerAr) ? <div className="pub-kicker">{line(locale, block.kicker, block.kickerAr)}</div> : null}
                <h1>{line(locale, block.title, block.titleAr)}</h1>
                <Rich value={line(locale, block.body, block.bodyAr)} />
                {block.button ? <Link className="pub-btn" href={href}>{line(locale, block.button, block.buttonAr)}</Link> : null}
              </div>
            </section>
          ));
        }
        if (block.type === "banner") {
          return frame("Image", (
            <figure className="pub-banner">
              <img src={block.image} alt="" />
              {line(locale, block.caption, block.captionAr) ? <figcaption>{line(locale, block.caption, block.captionAr)}</figcaption> : null}
            </figure>
          ));
        }
        if (block.type === "split") {
          return frame("Image and text", (
            <section className="pub-wrap pub-split">
              <img src={block.image} alt="" />
              <div>
                <h2>{line(locale, block.title, block.titleAr)}</h2>
                <Rich value={line(locale, block.body, block.bodyAr)} />
              </div>
            </section>
          ));
        }
        if (block.type === "stats") {
          return frame("Figures", (
            <section className="pub-stats">
              <div className="pub-wrap pub-stats-row">
                {block.items.map((item, index) => (
                  <article key={`${item.title}-${index}`}>
                    <b>{line(locale, item.title, item.titleAr)}</b>
                    <span>{line(locale, item.text, item.textAr)}</span>
                  </article>
                ))}
              </div>
            </section>
          ));
        }
        if (block.type === "steps") {
          return frame("Steps", (
            <section className="pub-wrap pub-block">
              <h2>{line(locale, block.title, block.titleAr)}</h2>
              <div className="pub-steps">
                {block.items.map((item, index) => (
                  <article key={`${item.title}-${index}`}>
                    <em>{String(index + 1).padStart(2, "0")}</em>
                    <b>{line(locale, item.title, item.titleAr)}</b>
                    <Rich value={line(locale, item.text, item.textAr)} />
                  </article>
                ))}
              </div>
            </section>
          ));
        }
        if (block.type === "features") {
          return frame("Cards", (
            <section className="pub-wrap pub-block">
              <h2>{line(locale, block.title, block.titleAr)}</h2>
              <div className="pub-grid">
                {block.items.map((item, index) => (
                  <article key={`${item.title}-${index}`} className="pub-card">
                    <b>{line(locale, item.title, item.titleAr)}</b>
                    <Rich value={line(locale, item.text, item.textAr)} />
                  </article>
                ))}
              </div>
            </section>
          ));
        }
        if (block.type === "cta") {
          return frame("Call to action", (
            <section className="pub-wrap">
              <div className="pub-cta">
                <h2>{line(locale, block.title, block.titleAr)}</h2>
                <Rich value={line(locale, block.body, block.bodyAr)} />
                {block.button ? <Link className="pub-btn" href={block.href || `/${locale}/signin`}>{line(locale, block.button, block.buttonAr)}</Link> : null}
              </div>
            </section>
          ));
        }
        if (block.type === "html") {
          return frame("HTML", (
            <section className="pub-wrap pub-html">
              <Rich value={line(locale, block.html, block.htmlAr)} />
            </section>
          ));
        }
        return frame("Text", (
          <section className="pub-wrap pub-block">
            <h2>{line(locale, block.title, block.titleAr)}</h2>
            <Rich value={line(locale, block.body, block.bodyAr)} />
          </section>
        ));
      })}
    </>
  );
}
