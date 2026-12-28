const ALLOWED = new Set(["a", "b", "blockquote", "br", "em", "h1", "h2", "h3", "h4", "i", "img", "li", "ol", "p", "strong", "u", "ul"]);

/** Keep a small set of formatting tags. Drop scripts, styles, and every other tag. */
export function sanitizeHtml(input: string): string {
  const stripped = input
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|iframe|object|embed|form|svg)[\s\S]*?>[\s\S]*?<\/\1>/gi, "")
    .replace(/<(script|style|iframe|object|embed|form|svg)[^>]*\/?>/gi, "");
  return stripped.replace(/<\/?([a-z0-9]+)([^>]*)>/gi, (full, name: string, attrs: string) => {
    const tag = name.toLowerCase();
    if (!ALLOWED.has(tag)) return "";
    if (full.startsWith("</")) return `</${tag}>`;
    if (tag === "br") return "<br>";
    if (tag === "a") {
      const href = /href\s*=\s*["']([^"']+)["']/i.exec(attrs)?.[1] ?? "";
      if (!/^(https?:|mailto:|\/|#)/i.test(href)) return "<a>";
      return `<a href="${href.replace(/"/g, "")}" rel="noopener">`;
    }
    if (tag === "img") {
      const src = /src\s*=\s*["']([^"']+)["']/i.exec(attrs)?.[1] ?? "";
      if (!/^(https?:|\/|data:image\/)/i.test(src)) return "";
      const alt = /alt\s*=\s*["']([^"']*)["']/i.exec(attrs)?.[1] ?? "";
      return `<img src="${src.replace(/"/g, "")}" alt="${alt.replace(/"/g, "")}">`;
    }
    return `<${tag}>`;
  });
}

/** Plain text stays text. Markup is cleaned before it is shown. */
export function richHtml(value: string): string {
  const text = value ?? "";
  if (!text.trim()) return "";
  if (!/<[a-z][\s\S]*>/i.test(text)) {
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\n/g, "<br>");
  }
  return sanitizeHtml(text);
}
