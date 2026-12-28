"use client";

import { useState } from "react";
import { Download, FileUp, Truck } from "lucide-react";
import { Modal } from "@/components/admin/kit";
import { useRegistry } from "@/components/admin/store";
import { useT } from "@/components/admin/i18n";
import { parsePodSheet, podTemplateCsv, type PodUpdate } from "@/lib/docno";
import type { PodApplyResult } from "@/data/registry";

function downloadText(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  const link = document.createElement("a");
  const click = () => link.click();
  link.href = url;
  link.download = name;
  click();
  URL.revokeObjectURL(url);
}

async function readSheet(file: File) {
  if (file.name.toLowerCase().endsWith(".csv") || file.type.includes("csv") || file.type.startsWith("text/")) {
    const text = await file.text();
    return text
      .replace(/^\uFEFF/, "")
      .split(/\r?\n/)
      .filter((line) => line.trim())
      .map((line) => {
        const cells: string[] = [];
        let cell = "";
        let quoted = false;
        for (let index = 0; index < line.length; index += 1) {
          const char = line[index];
          if (quoted) {
            if (char === '"' && line[index + 1] === '"') {
              cell += '"';
              index += 1;
            } else if (char === '"') quoted = false;
            else cell += char;
          } else if (char === '"') quoted = true;
          else if (char === ",") {
            cells.push(cell);
            cell = "";
          } else cell += char;
        }
        cells.push(cell);
        return cells;
      });
  }
  const { readSheet } = await import("read-excel-file/browser");
  return (await readSheet(file)) as unknown[][];
}

export function PodDialog() {
  const registry = useRegistry();
  const t = useT();
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<PodUpdate[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [result, setResult] = useState<PodApplyResult | null>(null);

  async function take(file: File) {
    setBusy(true);
    setError("");
    setResult(null);
    setFileName(file.name);
    try {
      const table = await readSheet(file);
      const parsed = parsePodSheet(table);
      setRows(parsed.rows);
      setError(parsed.error ?? "");
    } catch {
      setRows([]);
      setError(t("That file could not be read. Use .xlsx or .csv.", "تعذّرت قراءة الملف. استخدم ‎.xlsx أو ‎.csv."));
    } finally {
      setBusy(false);
    }
  }

  function commit() {
    if (!rows.length) return;
    const applied = registry.importDocumentPod(rows);
    setResult(applied);
    if (applied.lines && !applied.skipped.length) registry.closePod();
  }

  const preview = rows.slice(0, 8);

  return (
    <Modal
      title={t("Upload POD", "رفع إثبات التسليم")}
      subtitle={t(
        "Notices are N2026000001, hearings H2026000001, awards A2026000001. The sheet updates that document.",
        "الإخطارات N2026000001، والجلسات H2026000001، والأحكام A2026000001. يحدّث الملف ذلك المستند.",
      )}
      onClose={registry.closePod}
      size="lg"
      footer={
        <>
          <button type="button" className="dk-btn" onClick={() => downloadText("sulh-pod-template.csv", podTemplateCsv(registry.cases))}>
            <Download size={14} /> {t("Download template", "تنزيل النموذج")}
          </button>
          <span style={{ flex: 1 }} />
          <button type="button" className="dk-btn" onClick={registry.closePod}>
            {t("Cancel", "إلغاء")}
          </button>
          <button type="button" className="dk-btn solid" disabled={!rows.length || busy} onClick={commit}>
            <FileUp size={14} /> {t("Update", "تحديث")} {rows.length ? rows.length : ""}
          </button>
        </>
      }
    >
      <p className="im-muted">
        {t(
          "Download the template, set the courier slip, and set status to delivered or returned. Each row is matched on document number and checked against the case number.",
          "نزّل النموذج، وأدخل رقم بوليصة الشحن، واضبط الحالة إلى تم التسليم أو مرتجع. يُطابق كل صف رقم المستند ويُتحقق من رقم القضية.",
        )}
      </p>
      <label
        className="im-drop"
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
          if (file) void take(file);
        }}
      >
        <input
          type="file"
          accept=".xlsx,.csv,text/csv"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void take(file);
          }}
        />
        <Truck size={22} />
        <strong>{busy ? t("Reading…", "جارٍ القراءة…") : fileName || t("Drop the courier sheet here", "أسقط كشف الشحن هنا")}</strong>
        <small>{t("document_no, case_number, courier_slip, status", "document_no وcase_number وcourier_slip وstatus")}</small>
      </label>
      {error ? <p className="im-error">{error}</p> : null}
      {preview.length ? (
        <div className="dk-table-wrap">
          <table className="dk-table">
            <thead>
              <tr>
                <th>{t("Document", "المستند")}</th>
                <th>{t("Case", "القضية")}</th>
                <th>{t("Slip", "البوليصة")}</th>
                <th>{t("Status", "الحالة")}</th>
              </tr>
            </thead>
            <tbody>
              {preview.map((row) => (
                <tr key={`${row.documentNo}-${row.caseNumber}`}>
                  <td>{row.documentNo}</td>
                  <td>{row.caseNumber || "—"}</td>
                  <td>{row.slip || "—"}</td>
                  <td>{row.status || t("unchanged", "بلا تغيير")}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length > preview.length ? (
            <p className="im-muted">
              {t(`And ${rows.length - preview.length} more rows.`, `و${rows.length - preview.length} صفوف أخرى.`)}
            </p>
          ) : null}
        </div>
      ) : null}
      {result?.skipped.length ? (
        <div className="dk-table-wrap">
          <p className="im-muted">
            {result.lines
              ? t(`${result.lines} updated. These rows were skipped.`, `تم تحديث ${result.lines}. تم تخطي هذه الصفوف.`)
              : t("Nothing was updated.", "لم يتم تحديث شيء.")}
          </p>
          <table className="dk-table">
            <tbody>
              {result.skipped.slice(0, 12).map((row, index) => (
                <tr key={`${row.no}-${index}`}>
                  <td>{row.no}</td>
                  <td>{row.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </Modal>
  );
}
