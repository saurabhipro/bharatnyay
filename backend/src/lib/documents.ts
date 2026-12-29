import { SULHE } from "@/lib/site";
import { PLATFORM_BRAND } from "@/lib/brand";
import { PDFDocument, StandardFonts, degrees, rgb, type PDFFont, type PDFPage, type RGB } from "pdf-lib";
import { type CaseFile, type Charge, type MilestoneCode, type StageConfig } from "@/data/registry";
import type { Template, TemplateKind } from "@/data/masters";
import { money } from "@/lib/currency";
import { documentNo } from "@/lib/docno";

const INK = rgb(0.059, 0.09, 0.165);
const MUTED = rgb(0.392, 0.455, 0.545);
const LINE = rgb(0.894, 0.906, 0.925);

export type DocBrand = { orgName: string; logo: string | null; wordmark?: string; bar?: string; accent?: string; light?: boolean; serif?: boolean };

function hexRgb(hex: string): RGB {
  const value = hex.replace("#", "");
  const full = value.length === 3 ? value.split("").map((c) => c + c).join("") : value;
  const n = Number.parseInt(full, 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

function tint(color: RGB, amount: number): RGB {
  return rgb(color.red + (1 - color.red) * amount, color.green + (1 - color.green) * amount, color.blue + (1 - color.blue) * amount);
}

function palette(brand?: DocBrand) {
  const accent = hexRgb(brand?.accent ?? "#1e40af");
  const band = brand?.light ? accent : hexRgb(brand?.bar ?? "#0b1f3a");
  return { accent, band, panel: tint(accent, 0.95), soft: tint(band, 0.72) };
}
const OK = rgb(0.059, 0.463, 0.431);
const WARN = rgb(0.706, 0.325, 0.035);
const BACK = rgb(0.706, 0.137, 0.094);

const SCALE_ICON = [
  "M12 3 L12 21",
  "M7 21 L17 21",
  "M3 7 L5 7 C7 7 10 6 12 5 C14 6 17 7 19 7 L21 7",
  "M2 16 L5 8 L8 16 C7 17.3 3 17.3 2 16 Z",
  "M16 16 L19 8 L22 16 C21 17.3 17 17.3 16 16 Z",
];

const SHIELD_ICON = [
  "M20 13 C20 18 16.5 20.5 12.3 22 C12.1 22 11.9 22 11.7 22 C7.5 20.5 4 18 4 13 L4 6 C4 5.4 4.4 5 5 5 C7 5 9.5 3.8 11.2 2.3 C11.7 1.9 12.3 1.9 12.8 2.3 C14.5 3.8 17 5 19 5 C19.6 5 20 5.4 20 6 Z",
  "M9 12 L11 14 L15 10",
];

async function embedLogo(pdf: PDFDocument, dataUrl: string | null) {
  if (!dataUrl) return null;
  try {
    if (dataUrl.startsWith("data:image/png")) return await pdf.embedPng(dataUrl);
    if (/^data:image\/jpe?g/.test(dataUrl)) return await pdf.embedJpg(dataUrl);
  } catch {
    return null;
  }
  return null;
}

function hash(text: string) {
  let value = 2166136261;
  for (const char of text) {
    value ^= char.charCodeAt(0);
    value = Math.imul(value, 16777619) >>> 0;
  }
  return value;
}

function fingerprint(text: string) {
  let seed = hash(text);
  const half = Array.from({ length: 15 * 8 }, () => {
    seed = Math.imul(seed ^ (seed >>> 15), 2246822507) >>> 0;
    return seed % 100 < 48;
  });
  const finder = (row: number, column: number) => {
    const r = row < 5 ? row : row > 9 ? row - 10 : -1;
    const c = column < 5 ? column : column > 9 ? column - 10 : -1;
    if (r < 0 || c < 0 || (row > 9 && column > 9)) return null;
    return r === 0 || r === 4 || c === 0 || c === 4 || (r === 2 && c === 2);
  };
  const cells: boolean[] = [];
  for (let row = 0; row < 15; row += 1) {
    for (let column = 0; column < 15; column += 1) {
      cells.push(finder(row, column) ?? half[row * 8 + (column < 8 ? column : 14 - column)]);
    }
  }
  return cells;
}

function verifyCode(text: string) {
  return hash(text).toString(36).toUpperCase().padStart(7, "0").slice(0, 7).replace(/(.{4})/, "$1-");
}

function stampFor(file: CaseFile, kind: TemplateKind, accent: RGB, code?: MilestoneCode): { label: string; color: RGB } {
  if (kind === "invoice") {
    const open = file.charges.some((charge) => charge.status !== "paid");
    return open ? { label: "PAYMENT DUE", color: WARN } : { label: "PAID", color: OK };
  }
  const line =
    kind === "notice"
      ? file.notices.find((item) => item.code === code)
      : kind === "hearing"
        ? file.hearings.find((item) => item.code === code)
        : kind === "award"
          ? file.awards[0]
          : file.interim[0];
  if (line?.pod === "done") return { label: "DELIVERED", color: OK };
  if (line?.pod === "returned") return { label: "RETURNED", color: BACK };
  if (line?.pod === "pending") return { label: "IN TRANSIT", color: WARN };
  return { label: kind === "award" ? "FINAL" : "ISSUED", color: accent };
}

export function fillTemplate(text: string, file: CaseFile, flow: StageConfig[], code?: MilestoneCode) {
  const hearing = file.hearings.find((line) => line.code === code) ?? file.hearings.find((line) => line.outcome === "Listed");
  const values: Record<string, string> = {
    customer_name: file.customer,
    case_number: file.caseNumber,
    loan_number: file.loanNumber,
    lender: file.lender,
    financed_amount: money(file.financed),
    current_pos: money(file.pos),
    claim_amount: money(file.claim),
    stage: flow.find((item) => item.code === (code ?? file.milestone))?.name ?? "",
    hearing_date: hearing?.when ?? "to be fixed",
    hearing_mode: hearing?.mode ?? "video",
    arbitrator: file.arbitrator || "the tribunal",
    case_manager: file.caseManager || "the registry",
    seat: file.seat,
    emirate: file.emirate,
    today: new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }),
  };
  return text.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);
}

function safe(text: string) {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[^\x20-\x7E\u00A0-\u00FF\u2013\u2014\u2022\u20AC\n]/g, (char) => char.normalize("NFD").replace(/[\u0300-\u036f]/g, ""))
    .replace(/[^\x20-\x7E\u00A0-\u00FF\u2013\u2014\u2022\u20AC\n]/g, "?");
}

function wrap(text: string, font: PDFFont, size: number, width: number) {
  const lines: string[] = [];
  for (const paragraph of safe(text).split("\n")) {
    if (!paragraph.trim()) {
      lines.push("");
      continue;
    }
    let line = "";
    for (const word of paragraph.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) > width && line) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    lines.push(line);
  }
  return lines;
}

const TITLES: Record<TemplateKind, string> = {
  notice: "NOTICE",
  hearing: "NOTICE OF HEARING",
  interim: "INTERIM ORDER",
  award: "ARBITRAL AWARD",
  invoice: "TAX INVOICE",
};

export async function buildDocument({
  file,
  kind,
  code,
  template,
  flow,
  brand,
  cases,
  appointUrl,
  text,
}: {
  file: CaseFile;
  kind: TemplateKind;
  code?: MilestoneCode;
  template?: Template;
  flow: StageConfig[];
  brand?: DocBrand;
  cases?: CaseFile[];
  appointUrl?: string;
  text?: string;
}) {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(brand?.serif ? StandardFonts.TimesRoman : StandardFonts.Helvetica);
  const bold = await pdf.embedFont(brand?.serif ? StandardFonts.TimesRomanBold : StandardFonts.HelveticaBold);
  const { accent, band, panel, soft } = palette(brand);
  let page: PDFPage = pdf.addPage([595.28, 841.89]);
  const { width, height } = page.getSize();
  const margin = 56;
  const inner = width - margin * 2;
  const subject = template ? fillTemplate(template.subject, file, flow, code) : TITLES[kind];
  const body = text?.trim() || (template ? fillTemplate(template.body, file, flow, code) : "");
  const docKind = kind === "notice" || kind === "hearing" || kind === "award" ? kind : null;
  const numbered = docKind && cases ? documentNo(cases, file.id, docKind, code ?? (kind === "award" ? "award" : kind)) : "";
  const reference = numbered || `${file.caseNumber}/${(code ?? kind).toUpperCase().replace("_", "-")}`;
  const slip =
    kind === "notice"
      ? file.notices.find((item) => item.code === code)?.slip
      : kind === "hearing"
        ? file.hearings.find((item) => item.code === code)?.slip
        : kind === "award"
          ? file.awards[0]?.slip
          : "";

  pdf.setTitle(subject);
  pdf.setAuthor(`${PLATFORM_BRAND} Registry`);
  const stamp = stampFor(file, kind, accent, code);
  const orgName = safe(brand?.orgName?.trim() || PLATFORM_BRAND);
  const logo = await embedLogo(pdf, brand?.logo ?? null);
  const wordmark = await embedLogo(pdf, brand?.wordmark ?? null);

  const header = (target: PDFPage) => {
    target.drawRectangle({ x: 0, y: height - 72, width, height: 72, color: band });
    target.drawRectangle({ x: 0, y: height - 75, width, height: 3, color: accent });
    if (logo) {
      const box = 36;
      const fit = logo.scaleToFit(box - 6, box - 6);
      target.drawRectangle({ x: margin - 1, y: height - 54, width: box, height: box, color: rgb(1, 1, 1) });
      target.drawImage(logo, { x: margin - 1 + (box - fit.width) / 2, y: height - 54 + (box - fit.height) / 2, width: fit.width, height: fit.height });
    } else {
      target.drawCircle({ x: margin + 17, y: height - 36, size: 17, color: rgb(1, 1, 1), opacity: 0.1, borderColor: rgb(1, 1, 1), borderOpacity: 0.35, borderWidth: 0.8 });
      for (const path of SCALE_ICON) {
        target.drawSvgPath(path, { x: margin + 5, y: height - 24, scale: 1, borderColor: rgb(1, 1, 1), borderWidth: 1.4 });
      }
    }
    if (wordmark) {
      const fit = wordmark.scaleToFit(260, 19);
      target.drawImage(wordmark, { x: margin + 44, y: height - 39, width: fit.width, height: fit.height });
    } else {
      target.drawText(orgName, { x: margin + 44, y: height - 36, size: 16, font: bold, color: rgb(1, 1, 1) });
    }
    target.drawText("Online Dispute Resolution Registry", { x: margin + 44, y: height - 51, size: 8.5, font: regular, color: soft });
    const tag = TITLES[kind];
    target.drawText(tag, { x: width - margin - bold.widthOfTextAtSize(tag, 10), y: height - 34, size: 10, font: bold, color: rgb(1, 1, 1) });
    const ref = safe(reference);
    target.drawText(ref, { x: width - margin - regular.widthOfTextAtSize(ref, 8), y: height - 49, size: 8, font: regular, color: soft });
    target.drawText("SAMPLE", {
      x: width / 2 - 150,
      y: height / 2 - 60,
      size: 96,
      font: bold,
      color: band,
      opacity: SULHE ? 0.09 : 0.035,
      rotate: degrees(35),
    });
  };

  const footer = (target: PDFPage, number: number) => {
    target.drawLine({ start: { x: margin, y: 50 }, end: { x: width - margin, y: 50 }, thickness: 0.6, color: LINE });
    target.drawText(`Generated from the ${PLATFORM_BRAND} demonstration registry. Sample document; not a court record.`, {
      x: margin,
      y: 36,
      size: 7.5,
      font: regular,
      color: MUTED,
    });
    const label = `Page ${number}`;
    target.drawText(label, { x: width - margin - regular.widthOfTextAtSize(label, 7.5), y: 36, size: 7.5, font: regular, color: MUTED });
  };

  header(page);
  let y = height - 112;

  const stampWidth = bold.widthOfTextAtSize(stamp.label, 8.5) + 22;
  page.drawRectangle({
    x: width - margin - stampWidth,
    y: y - 6,
    width: stampWidth,
    height: 20,
    borderColor: stamp.color,
    borderWidth: 1.2,
    color: stamp.color,
    opacity: 0.08,
    borderOpacity: 1,
  });
  page.drawCircle({ x: width - margin - stampWidth + 9, y: y + 4, size: 2.6, color: stamp.color });
  page.drawText(stamp.label, { x: width - margin - stampWidth + 15, y: y + 1, size: 8.5, font: bold, color: stamp.color });
  if (slip) {
    const slipText = `Slip ${safe(slip)}`;
    page.drawText(slipText, { x: width - margin - regular.widthOfTextAtSize(slipText, 8), y: y - 20, size: 8, font: regular, color: MUTED });
  }

  for (const line of wrap(subject, bold, 14, inner - stampWidth - 16).slice(0, 2)) {
    page.drawText(line, { x: margin, y, size: 14, font: bold, color: INK });
    y -= 18;
  }
  y -= 8;
  page.drawRectangle({ x: margin, y: y - 50, width: inner, height: 62, color: panel, borderColor: LINE, borderWidth: 0.6 });
  y -= 2;

  const meta: [string, string][] = [
    ["Reference", reference],
    ["Case", file.caseNumber],
    [SULHE ? "Client ref." : "Facility", file.loanNumber],
    ["Seat", file.seat],
    ["Claimant", file.lender],
    ["Respondent", file.customer],
  ];
  const col = inner / 2;
  meta.forEach(([label, value], index) => {
    const x = margin + 12 + (index % 2) * col;
    const rowY = y - Math.floor(index / 2) * 18;
    page.drawCircle({ x: x + 2, y: rowY + 3, size: 1.8, color: accent });
    page.drawText(label.toUpperCase(), { x: x + 9, y: rowY, size: 7, font: bold, color: MUTED });
    page.drawText(safe(value), { x: x + 78, y: rowY, size: 9.5, font: regular, color: INK, maxWidth: col - 92 });
  });
  y -= Math.ceil(meta.length / 2) * 18 + 30;

  let pageNumber = 1;
  const ensure = (needed: number) => {
    if (y - needed > 70) return;
    footer(page, pageNumber);
    page = pdf.addPage([595.28, 841.89]);
    pageNumber += 1;
    header(page);
    y = height - 110;
  };

  for (const line of wrap(body, regular, 10.5, inner)) {
    ensure(16);
    if (line) page.drawText(line, { x: margin, y, size: 10.5, font: regular, color: INK, lineHeight: 15 });
    y -= 15.5;
  }

  if (kind === "invoice") {
    const charges: Charge[] = file.charges;
    y -= 10;
    ensure(60);
    page.drawRectangle({ x: margin, y: y - 6, width: inner, height: 22, color: rgb(0.973, 0.976, 0.98) });
    page.drawText("DESCRIPTION", { x: margin + 10, y, size: 7.5, font: bold, color: MUTED });
    page.drawText("STATUS", { x: margin + inner * 0.55, y, size: 7.5, font: bold, color: MUTED });
    page.drawText("AMOUNT", { x: width - margin - 10 - bold.widthOfTextAtSize("AMOUNT", 7.5), y, size: 7.5, font: bold, color: MUTED });
    y -= 26;
    let total = 0;
    for (const charge of charges) {
      ensure(22);
      total += charge.amount;
      const amount = safe(money(charge.amount));
      page.drawText(safe(charge.label), { x: margin + 10, y, size: 10, font: regular, color: INK });
      page.drawText(charge.status, { x: margin + inner * 0.55, y, size: 10, font: regular, color: MUTED });
      page.drawText(amount, { x: width - margin - 10 - regular.widthOfTextAtSize(amount, 10), y, size: 10, font: regular, color: INK });
      y -= 8;
      page.drawLine({ start: { x: margin, y }, end: { x: width - margin, y }, thickness: 0.5, color: LINE });
      y -= 16;
    }
    if (!charges.length) {
      page.drawText("No charges on this case yet.", { x: margin + 10, y, size: 10, font: regular, color: MUTED });
      y -= 24;
    }
    const vat = Math.round(total * 0.05);
    for (const [label, value, strong] of [
      ["Subtotal", total, false],
      ["VAT 5%", vat, false],
      ["Total due", total + vat, true],
    ] as const) {
      ensure(20);
      const text = safe(money(value));
      const font = strong ? bold : regular;
      page.drawText(label, { x: margin + inner * 0.55, y, size: 10, font, color: INK });
      page.drawText(text, { x: width - margin - 10 - font.widthOfTextAtSize(text, 10), y, size: 10, font, color: INK });
      y -= 18;
    }
  }

  if (kind === "notice" && appointUrl) {
    ensure(130);
    y -= 8;
    const QR = (await import("qrcode")).default;
    const qr = await pdf.embedPng(await QR.toDataURL(appointUrl, { margin: 0, width: 180, errorCorrectionLevel: "M" }));
    const boxBottom = y - 100;
    page.drawRectangle({ x: margin, y: boxBottom, width: inner, height: 108, color: panel, borderColor: LINE, borderWidth: 0.6 });
    page.drawImage(qr, { x: margin + 14, y: boxBottom + 18, width: 72, height: 72 });
    const hearing = file.hearings.find((line) => line.code === "hearing_1");
    const hint = file.arbitrator
      ? `Appointed: ${file.arbitrator}${hearing?.booked || hearing?.outcome === "Listed" ? `. Hearing 1: ${hearing.when}` : ""}.`
      : "The claimant scans this code and chooses from the panel. The hearing is then booked on that person's next free hour.";
    let textY = boxBottom + 84;
    page.drawText("Choose the arbitrator", { x: margin + 100, y: textY, size: 12, font: bold, color: INK });
    textY -= 16;
    for (const line of wrap(hint, regular, 9, inner - 120).slice(0, 3)) {
      page.drawText(line, { x: margin + 100, y: textY, size: 9, font: regular, color: MUTED });
      textY -= 12;
    }
    page.drawText(safe(appointUrl), { x: margin + 100, y: boxBottom + 12, size: 7.5, font: regular, color: accent, maxWidth: inner - 120 });
    y = boxBottom - 16;
  }

  if (kind === "award" || kind === "interim") {
    ensure(90);
    y -= 30;
    page.drawLine({ start: { x: width - margin - 180, y }, end: { x: width - margin, y }, thickness: 0.6, color: INK });
    page.drawText(safe(file.arbitrator || "Arbitrator"), { x: width - margin - 180, y: y - 14, size: 10, font: bold, color: INK });
    page.drawText("Sole arbitrator", { x: width - margin - 180, y: y - 27, size: 8.5, font: regular, color: MUTED });
    y -= 30;
  }

  ensure(96);
  y -= 24;
  page.drawRectangle({ x: margin, y: y - 62, width: inner, height: 70, color: panel, borderColor: LINE, borderWidth: 0.6 });
  const cells = fingerprint(reference);
  const cell = 3.4;
  cells.forEach((on, index) => {
    if (!on) return;
    page.drawRectangle({ x: margin + 12 + (index % 15) * cell, y: y - 56 + Math.floor(index / 15) * cell, width: cell, height: cell, color: band });
  });
  for (const path of SHIELD_ICON) {
    page.drawSvgPath(path, { x: margin + 76, y: y - 4, scale: 0.75, borderColor: OK, borderWidth: 1.4 });
  }
  page.drawText("Registry verification", { x: margin + 100, y: y - 14, size: 9.5, font: bold, color: INK });
  page.drawText(`Reference ${safe(reference)}`, { x: margin + 100, y: y - 28, size: 8.5, font: regular, color: MUTED });
  page.drawText(`Code ${verifyCode(reference)}  ·  Issued by the ${PLATFORM_BRAND} demo registry`, { x: margin + 100, y: y - 41, size: 8.5, font: regular, color: MUTED });
  page.drawText("Quote the reference in any reply. This sample carries no legal effect.", { x: margin + 100, y: y - 54, size: 8, font: regular, color: MUTED });

  footer(page, pageNumber);
  return pdf.save();
}
