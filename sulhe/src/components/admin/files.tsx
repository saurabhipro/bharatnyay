"use client";

import { useEffect, useState } from "react";
import { Download, Eye, File, FileImage, FileSpreadsheet, FileText, Trash2, UploadCloud } from "lucide-react";
import { Modal } from "@/components/admin/kit";
import { useRegistry } from "@/components/admin/store";
import { UPLOAD_CATEGORIES, type CaseFile, type CaseUpload, type UploadCategory } from "@/data/registry";
import { deleteBlob, formatBytes, getBlob, MAX_FILE, putBlob } from "@/lib/blobs";
import type { Locale } from "@/lib/paths";

const CATEGORY_AR: Record<UploadCategory, string> = {
  Evidence: "بيّنة",
  Pleading: "مذكرة",
  Correspondence: "مراسلات",
  Identity: "إثبات هوية",
  "Statement of account": "كشف حساب",
  Other: "أخرى",
};

function tx(locale: Locale, en: string, ar: string) {
  return locale === "ar" ? ar : en;
}

function iconFor(type: string) {
  if (type.startsWith("image/")) return FileImage;
  if (type === "application/pdf" || type.startsWith("text/")) return FileText;
  if (type.includes("sheet") || type.includes("excel") || type.includes("csv")) return FileSpreadsheet;
  return File;
}

function previewable(type: string) {
  return type.startsWith("image/") || type === "application/pdf" || type.startsWith("text/");
}

async function openBlob(upload: CaseUpload, mode: "download" | "url") {
  const blob = await getBlob(upload.id);
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  if (mode === "url") return url;
  const link = document.createElement("a");
  link.href = url;
  link.download = upload.name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return null;
}

function Preview({ upload, onClose, locale }: { upload: CaseUpload; onClose: () => void; locale: Locale }) {
  const [state, setState] = useState<{ url: string; missing: boolean }>({ url: "", missing: false });

  useEffect(() => {
    let url = "";
    let alive = true;
    openBlob(upload, "url").then((value) => {
      if (!alive) {
        if (value) URL.revokeObjectURL(value);
        return;
      }
      url = value ?? "";
      setState({ url, missing: !value });
    });
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [upload]);

  return (
    <Modal
      title={upload.name}
      subtitle={`${locale === "ar" ? CATEGORY_AR[upload.category] : upload.category} · ${formatBytes(upload.size)} · ${upload.uploadedBy}`}
      onClose={onClose}
      size="xl"
      footer={
        <>
          <span style={{ flex: 1 }} />
          {state.url ? (
            <a className="dk-btn solid" href={state.url} download={upload.name}>
              <Download size={14} /> {tx(locale, "Download", "تنزيل")}
            </a>
          ) : null}
        </>
      }
    >
      <div className="pv-frame">
        {state.missing ? <p className="im-error">{tx(locale, "This file is no longer stored in this browser.", "لم يعد هذا الملف محفوظاً في هذا المتصفح.")}</p> : null}
        {state.url && upload.type.startsWith("image/") ? (
          // eslint-disable-next-line @next/next/no-img-element -- local blob preview
          <img src={state.url} alt={upload.name} className="fl-image" />
        ) : null}
        {state.url && !upload.type.startsWith("image/") ? <iframe title={upload.name} src={state.url} className="fl-frame" /> : null}
      </div>
    </Modal>
  );
}

export function CaseFiles({ file, locale }: { file: CaseFile; locale: Locale }) {
  const registry = useRegistry();
  const [category, setCategory] = useState<UploadCategory>("Evidence");
  const [note, setNote] = useState("");
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<CaseUpload | null>(null);
  const uploads = file.files ?? [];
  const who = registry.viewer?.name ?? "Registry";
  const canUpload = registry.can("upload");

  const add = async (list: FileList | File[]) => {
    setError("");
    const files = Array.from(list);
    const tooBig = files.filter((item) => item.size > MAX_FILE);
    if (tooBig.length) setError(tx(locale, `Skipped ${tooBig.map((item) => item.name).join(", ")}: over 15 MB.`, `تم تخطي ${tooBig.map((item) => item.name).join("، ")}: أكبر من 15 ميغابايت.`));
    const ok = files.filter((item) => item.size <= MAX_FILE);
    setBusy(ok.length);
    for (const item of ok) {
      const id = `f-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      try {
        await putBlob(id, item);
        registry.addUpload(file.id, {
          id,
          name: item.name,
          size: item.size,
          type: item.type || "application/octet-stream",
          category,
          note: note.trim(),
          uploadedBy: who,
          uploadedAt: new Date().toLocaleString(locale === "ar" ? "ar-AE" : "en-GB", { dateStyle: "medium", timeStyle: "short" }),
        });
      } catch {
        setError(tx(locale, "The browser refused to store this file.", "رفض المتصفح حفظ هذا الملف."));
      }
      setBusy((count) => count - 1);
    }
    if (ok.length) {
      setNote("");
      registry.notify(tx(locale, `${ok.length} file(s) added to ${file.caseNumber}.`, `أضيف ${ok.length} ملف إلى ${file.caseNumber}.`));
    }
  };

  return (
    <div className="fl-wrap">
      {canUpload ? (
        <div className="fl-upload">
          <label
            className="fl-drop"
            data-drag={dragging}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              add(event.dataTransfer.files);
            }}
          >
            <input
              type="file"
              multiple
              onChange={(event) => {
                if (event.target.files) add(event.target.files);
                event.target.value = "";
              }}
            />
            <UploadCloud size={22} />
            <strong>{busy ? tx(locale, `Uploading ${busy}…`, `جارٍ رفع ${busy}…`) : tx(locale, "Drop files or browse", "أفلت الملفات أو تصفّح")}</strong>
            <small>{tx(locale, "PDF, images, Office files. Up to 15 MB each.", "PDF وصور وملفات أوفيس. حتى 15 ميغابايت لكل ملف.")}</small>
          </label>
          <div className="fl-meta">
            <label className="st-field">
              <span>{tx(locale, "Category", "التصنيف")}</span>
              <select value={category} onChange={(event) => setCategory(event.target.value as UploadCategory)}>
                {UPLOAD_CATEGORIES.map((item) => (
                  <option key={item} value={item}>
                    {locale === "ar" ? CATEGORY_AR[item] : item}
                  </option>
                ))}
              </select>
            </label>
            <label className="st-field">
              <span>{tx(locale, "Note (optional)", "ملاحظة (اختياري)")}</span>
              <input value={note} maxLength={120} onChange={(event) => setNote(event.target.value)} placeholder={tx(locale, "e.g. Signed facility agreement", "مثال: اتفاقية التسهيل الموقعة")} />
            </label>
          </div>
        </div>
      ) : null}
      {error ? <p className="im-error">{error}</p> : null}
      {uploads.length ? (
        <ul className="fl-list">
          {uploads.map((upload) => {
            const Icon = iconFor(upload.type);
            const mine = upload.uploadedBy === who || registry.viewer?.role === "admin";
            return (
              <li key={upload.id}>
                <span className="fl-icon">
                  <Icon size={16} />
                </span>
                <div className="fl-info">
                  <b title={upload.name}>{upload.name}</b>
                  <small>
                    <em>{locale === "ar" ? CATEGORY_AR[upload.category] : upload.category}</em> {formatBytes(upload.size)} · {upload.uploadedBy} · {upload.uploadedAt}
                  </small>
                  {upload.note ? <p>{upload.note}</p> : null}
                </div>
                <div className="fl-actions">
                  {previewable(upload.type) ? (
                    <button type="button" className="dk-btn" onClick={() => setPreview(upload)} title={tx(locale, "Preview", "معاينة")}>
                      <Eye size={14} />
                    </button>
                  ) : null}
                  <button type="button" className="dk-btn" onClick={() => openBlob(upload, "download")} title={tx(locale, "Download", "تنزيل")}>
                    <Download size={14} />
                  </button>
                  {mine ? (
                    <button
                      type="button"
                      className="dk-btn danger"
                      title={tx(locale, "Delete", "حذف")}
                      onClick={() => {
                        if (!window.confirm(tx(locale, `Remove ${upload.name}?`, `حذف ${upload.name}؟`))) return;
                        deleteBlob(upload.id).catch(() => undefined);
                        registry.removeUpload(file.id, upload.id);
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="fl-empty">{tx(locale, "No files uploaded on this case yet.", "لم تُرفع ملفات على هذه القضية بعد.")}</p>
      )}
      {preview ? <Preview upload={preview} locale={locale} onClose={() => setPreview(null)} /> : null}
    </div>
  );
}
