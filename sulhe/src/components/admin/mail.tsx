"use client";

import { at } from "@/lib/site";
import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  CheckCheck,
  FileText,
  Forward,
  Inbox,
  MailOpen,
  Paperclip,
  PenSquare,
  RefreshCw,
  Reply,
  ReplyAll,
  RotateCcw,
  Search,
  Send,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { brandedPdf, Modal, pdfName, useFlowConfirm } from "@/components/admin/kit";
import { useLocale } from "@/components/admin/i18n";
import { Shell } from "@/components/admin/Shell";
import { useRegistry, type ComposeDraft, type DocRequest } from "@/components/admin/store";
import { smtpReady, type MailMessage, type OutgoingMail } from "@/data/mail";
import { milestoneName, reached, type CaseFile } from "@/data/registry";
import { formatBytes } from "@/lib/blobs";
import { localePath, type Locale } from "@/lib/paths";

type Registry = ReturnType<typeof useRegistry>;
type Folder = "inbox" | "starred" | "sent" | "trash";

function tx(locale: Locale, en: string, ar: string) {
  return locale === "ar" ? ar : en;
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

function toBase64(bytes: Uint8Array) {
  let text = "";
  for (let index = 0; index < bytes.length; index += 0x8000) text += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  return btoa(text);
}

function newId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Documents a case can attach, limited to the stages it has reached. */
export function caseDocuments(file: CaseFile): DocRequest[] {
  const docs: DocRequest[] = [];
  for (const line of file.notices) if (reached(file, line.code)) docs.push({ caseId: file.id, kind: "notice", code: line.code, title: milestoneName.en[line.code] });
  for (const line of file.hearings)
    if (reached(file, line.code)) docs.push({ caseId: file.id, kind: "hearing", code: line.code, title: `${milestoneName.en[line.code]} notice` });
  if (file.interim.some((line) => line.pod !== "na")) docs.push({ caseId: file.id, kind: "interim", title: "Interim order 1" });
  if (file.milestone === "award") docs.push({ caseId: file.id, kind: "award", code: "award", title: "Final award" });
  docs.push({ caseId: file.id, kind: "invoice", title: "Invoice" });
  return docs;
}

export async function sendMail(registry: Registry, draft: ComposeDraft, files: File[] = []) {
  const attachments: OutgoingMail["attachments"] = [];
  for (const doc of draft.docs) {
    const file = registry.cases.find((item) => item.id === doc.caseId);
    if (!file) continue;
    const bytes = await brandedPdf({ ...registry, cases: registry.cases }, file, doc);
    attachments.push({ name: pdfName(file, doc, registry.cases), base64: toBase64(bytes), size: bytes.length });
  }
  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    attachments.push({ name: file.name, base64: toBase64(bytes), size: bytes.length });
  }

  const outgoing: OutgoingMail = { to: draft.to, cc: draft.cc, subject: draft.subject, body: draft.body, caseId: draft.caseId, inReplyTo: draft.inReplyTo, attachments };
  const smtp = registry.mailConfig.smtp;
  let status: MailMessage["status"] = "simulated";
  let messageId = `<${newId("sim")}@sulh.local>`;
  let error: string | undefined;

  if (smtpReady(smtp)) {
    const response = await fetch(at("/api/mail/send"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ smtp, mail: outgoing }) });
    const result = (await response.json().catch(() => ({ ok: false, error: "The mail server did not answer." }))) as { ok: boolean; error?: string; messageId?: string };
    status = result.ok ? "sent" : "failed";
    messageId = result.messageId ?? messageId;
    error = result.ok ? undefined : result.error;
  }

  registry.addMail({
    id: newId("m"),
    folder: "sent",
    from: smtp.fromEmail || smtp.user || registry.viewer?.email || "",
    fromName: registry.viewer?.name || smtp.fromName,
    to: draft.to,
    cc: draft.cc,
    subject: draft.subject || "(no subject)",
    body: draft.body,
    date: new Date().toISOString(),
    read: true,
    starred: false,
    caseId: draft.caseId,
    attachments: attachments.map(({ name, size }) => ({ name, size })),
    status,
    messageId,
    inReplyTo: draft.inReplyTo,
    error,
  });
  if (draft.caseId && status !== "failed") {
    registry.logActivity(draft.caseId, `Email ${status === "sent" ? "sent" : "recorded"} to ${draft.to}: ${draft.subject}`);
  }
  return { status, error };
}

export function ComposeDialog() {
  const registry = useRegistry();
  const locale = useLocale();
  const draft = registry.compose;
  const [form, setForm] = useState<ComposeDraft | null>(draft);
  const [files, setFiles] = useState<File[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  if (!draft || !form) return null;

  const ready = smtpReady(registry.mailConfig.smtp);
  const file = registry.cases.find((item) => item.id === form.caseId);
  const options = file ? caseDocuments(file).filter((doc) => !form.docs.some((item) => item.title === doc.title && item.caseId === doc.caseId)) : [];
  const set = (patch: Partial<ComposeDraft>) => setForm({ ...form, ...patch });

  const send = async () => {
    setError("");
    if (!form.to.includes("@")) {
      setError(tx(locale, "Add at least one recipient email.", "أضف بريد مستلم واحد على الأقل."));
      return;
    }
    setSending(true);
    try {
      const result = await sendMail(registry, form, files);
      if (result.status === "failed") {
        setError(result.error ?? tx(locale, "Sending failed.", "فشل الإرسال."));
        setSending(false);
        return;
      }
      registry.notify(
        result.status === "sent"
          ? tx(locale, `Email sent to ${form.to}.`, `أُرسل البريد إلى ${form.to}.`)
          : tx(locale, "Saved to Sent as simulated. Set up SMTP to deliver for real.", "حُفظت في المرسلة كمحاكاة. اضبط SMTP للإرسال الفعلي."),
      );
      registry.closeCompose();
    } catch {
      setError(tx(locale, "The attachments could not be prepared.", "تعذّر تجهيز المرفقات."));
      setSending(false);
    }
  };

  return (
    <Modal
      title={form.inReplyTo ? tx(locale, "Reply", "رد") : tx(locale, "New email", "رسالة جديدة")}
      subtitle={ready ? `${tx(locale, "From", "من")} ${registry.mailConfig.smtp.fromName} <${registry.mailConfig.smtp.fromEmail || registry.mailConfig.smtp.user}>` : undefined}
      onClose={registry.closeCompose}
      size="lg"
      footer={
        <>
          {error ? (
            <span className="ml-error">
              <AlertTriangle size={14} /> {error}
            </span>
          ) : null}
          <span style={{ flex: 1 }} />
          <button type="button" className="dk-btn" onClick={registry.closeCompose}>
            {tx(locale, "Discard", "تجاهل")}
          </button>
          <button type="button" className="dk-btn solid" disabled={sending} onClick={send}>
            {sending ? <RefreshCw size={14} className="ml-spin" /> : <Send size={14} />} {sending ? tx(locale, "Sending…", "جارٍ الإرسال…") : tx(locale, "Send", "إرسال")}
          </button>
        </>
      }
    >
      {!ready ? (
        <p className="ml-banner">
          <AlertTriangle size={14} />
          <span>
            {tx(locale, "Outgoing mail is not set up. This message will be saved to Sent as simulated.", "البريد الصادر غير مضبوط. ستُحفظ هذه الرسالة في المرسلة كمحاكاة.")}{" "}
            {registry.can("brand") ? <Link href={localePath(locale, "/workspace/settings#mail")}>{tx(locale, "Set up SMTP", "إعداد SMTP")}</Link> : null}
          </span>
        </p>
      ) : null}
      <div className="ml-form">
        <label className="st-field">
          <span>{tx(locale, "To", "إلى")}</span>
          <input value={form.to} onChange={(event) => set({ to: event.target.value })} placeholder="name@example.in, …" dir="ltr" />
        </label>
        <label className="st-field">
          <span>{tx(locale, "Cc", "نسخة")}</span>
          <input value={form.cc} onChange={(event) => set({ cc: event.target.value })} dir="ltr" />
        </label>
        <label className="st-field">
          <span>{tx(locale, "Case", "القضية")}</span>
          <select
            value={form.caseId}
            onChange={(event) => {
              const next = registry.cases.find((item) => item.id === event.target.value);
              set({ caseId: event.target.value, to: form.to || next?.email || "", docs: form.docs.filter((doc) => doc.caseId === event.target.value) });
            }}
          >
            <option value="">{tx(locale, "Not linked to a case", "غير مرتبطة بقضية")}</option>
            {registry.cases.map((item) => (
              <option key={item.id} value={item.id}>
                {item.caseNumber} · {item.customer}
              </option>
            ))}
          </select>
        </label>
        <label className="st-field">
          <span>{tx(locale, "Subject", "الموضوع")}</span>
          <input value={form.subject} onChange={(event) => set({ subject: event.target.value })} />
        </label>
        <label className="st-field ml-wide">
          <span>{tx(locale, "Message", "الرسالة")}</span>
          <textarea rows={9} value={form.body} onChange={(event) => set({ body: event.target.value })} />
        </label>
        <div className="ml-wide ml-attach">
          {form.docs.map((doc) => (
            <span key={`${doc.caseId}-${doc.title}`} className="ml-chip">
              <FileText size={13} /> {doc.title}.pdf
              <button type="button" aria-label={tx(locale, "Remove", "إزالة")} onClick={() => set({ docs: form.docs.filter((item) => item !== doc) })}>
                <X size={12} />
              </button>
            </span>
          ))}
          {files.map((item) => (
            <span key={item.name + item.size} className="ml-chip">
              <Paperclip size={13} /> {item.name} <small>{formatBytes(item.size)}</small>
              <button type="button" aria-label={tx(locale, "Remove", "إزالة")} onClick={() => setFiles(files.filter((entry) => entry !== item))}>
                <X size={12} />
              </button>
            </span>
          ))}
          {options.length ? (
            <select
              className="ml-add"
              value=""
              onChange={(event) => {
                const doc = options[Number(event.target.value)];
                if (doc) set({ docs: [...form.docs, doc] });
              }}
            >
              <option value="">{tx(locale, "+ Attach case document", "+ إرفاق مستند القضية")}</option>
              {options.map((doc, index) => (
                <option key={doc.title} value={index}>
                  {doc.title}
                </option>
              ))}
            </select>
          ) : null}
          <label className="dk-btn ml-file">
            <Paperclip size={14} /> {tx(locale, "Attach files", "إرفاق ملفات")}
            <input
              type="file"
              multiple
              onChange={(event) => {
                if (event.target.files) setFiles([...files, ...Array.from(event.target.files)]);
                event.target.value = "";
              }}
            />
          </label>
        </div>
      </div>
    </Modal>
  );
}

function quote(message: MailMessage, locale: Locale) {
  const when = new Date(message.date).toLocaleString(locale === "ar" ? "ar-AE" : "en-GB", { dateStyle: "medium", timeStyle: "short" });
  return `\n\n—\n${tx(locale, `On ${when}, ${message.fromName} wrote:`, `في ${when}، كتب ${message.fromName}:`)}\n${message.body
    .split("\n")
    .map((line) => `> ${line}`)
    .join("\n")}`;
}

function stripPrefix(subject: string) {
  return subject.replace(/^((re|fwd?):\s*)+/i, "");
}

function when(iso: string, locale: Locale) {
  const date = new Date(iso);
  const today = new Date();
  const sameDay = date.toDateString() === today.toDateString();
  return date.toLocaleString(locale === "ar" ? "ar-AE" : "en-GB", sameDay ? { timeStyle: "short" } : { day: "numeric", month: "short" });
}

export function MailScreen({ locale }: { locale: Locale }) {
  const registry = useRegistry();
  const { mail, mailConfig, viewer } = registry;
  const [folder, setFolder] = useState<Folder>("inbox");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [checked, setChecked] = useState<string[]>([]);
  const [syncing, setSyncing] = useState(false);
  const { askConfirm, dialog } = useFlowConfirm();

  const inFolder = (message: MailMessage, target: Folder) =>
    target === "starred" ? message.starred && message.folder !== "trash" : message.folder === target;

  const rows = useMemo(() => {
    const words = query.trim().toLowerCase();
    return mail
      .filter((message) => inFolder(message, folder))
      .filter((message) => !words || [message.fromName, message.from, message.to, message.subject, message.body].join(" ").toLowerCase().includes(words))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [mail, folder, query]);

  const open = mail.find((message) => message.id === openId && inFolder(message, folder)) ?? null;
  const file = open?.caseId ? registry.cases.find((item) => item.id === open.caseId) : undefined;
  const folders: { key: Folder; label: string; icon: typeof Inbox; count: number }[] = [
    { key: "inbox", label: tx(locale, "Inbox", "الوارد"), icon: Inbox, count: mail.filter((message) => message.folder === "inbox" && !message.read).length },
    { key: "starred", label: tx(locale, "Starred", "المميزة"), icon: Star, count: mail.filter((message) => inFolder(message, "starred")).length },
    { key: "sent", label: tx(locale, "Sent", "المرسلة"), icon: Send, count: mail.filter((message) => message.folder === "sent").length },
    { key: "trash", label: tx(locale, "Trash", "المحذوفات"), icon: Trash2, count: mail.filter((message) => message.folder === "trash").length },
  ];

  const select = (message: MailMessage) => {
    setOpenId(message.id);
    if (!message.read) registry.updateMail([message.id], { read: true });
  };

  const sync = async () => {
    setSyncing(true);
    try {
      const response = await fetch(at("/api/mail/inbox"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ imap: mailConfig.imap, limit: 30 }) });
      const result = (await response.json()) as { ok: boolean; error?: string; messages?: MailMessage[] };
      if (!result.ok) registry.notify(result.error ?? tx(locale, "Could not reach the mailbox.", "تعذّر الوصول إلى صندوق البريد."));
      else {
        const added = registry.mergeInbox(result.messages ?? []);
        registry.notify(added ? tx(locale, `${added} new message(s).`, `${added} رسالة جديدة.`) : tx(locale, "Inbox is up to date.", "الوارد محدّث."));
      }
    } catch {
      registry.notify(tx(locale, "Could not reach the mailbox.", "تعذّر الوصول إلى صندوق البريد."));
    }
    setSyncing(false);
  };

  const reply = (message: MailMessage, all: boolean) => {
    const own = [viewer?.email, mailConfig.smtp.fromEmail, mailConfig.smtp.user].filter(Boolean).map((value) => value!.toLowerCase());
    const others = [message.to, message.cc]
      .join(",")
      .split(",")
      .map((value) => value.trim())
      .filter((value) => value && !own.some((mine) => value.toLowerCase().includes(mine)));
    registry.openCompose({
      to: message.folder === "sent" ? message.to : message.from,
      cc: all ? others.join(", ") : "",
      subject: `Re: ${stripPrefix(message.subject)}`,
      body: quote(message, locale),
      caseId: message.caseId,
      inReplyTo: message.messageId,
    });
  };

  const forward = (message: MailMessage) =>
    registry.openCompose({
      subject: `Fwd: ${stripPrefix(message.subject)}`,
      body: `\n\n---------- Forwarded message ----------\nFrom: ${message.fromName} <${message.from}>\nDate: ${new Date(message.date).toUTCString()}\nSubject: ${message.subject}\nTo: ${message.to}\n\n${message.body}`,
      caseId: message.caseId,
    });

  const trash = (ids: string[]) => {
    if (folder === "trash") {
      if (!window.confirm(tx(locale, "Delete permanently?", "حذف نهائياً؟"))) return;
      registry.purgeMail(ids);
    } else registry.updateMail(ids, { folder: "trash" });
    setChecked([]);
    if (openId && ids.includes(openId)) setOpenId(null);
  };

  const all = rows.length > 0 && rows.every((message) => checked.includes(message.id));

  return (
    <Shell locale={locale}>
      <div className="dk-page ml-page">
        <div className="ml-top">
          <label className="ml-search">
            <Search size={16} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={tx(locale, "Search mail", "ابحث في البريد")} />
          </label>
          <span className="ml-status" data-live={smtpReady(mailConfig.smtp)}>
            <i />
            {smtpReady(mailConfig.smtp)
              ? tx(locale, `Sending through ${mailConfig.smtp.host}`, `الإرسال عبر ${mailConfig.smtp.host}`)
              : tx(locale, "Simulated sending · set up SMTP in Settings", "إرسال محاكاة · اضبط SMTP في الإعدادات")}
          </span>
        </div>

        <div className="ml-shell">
          <aside className="ml-folders">
            <button type="button" className="dk-btn solid ml-compose" onClick={() => registry.openCompose({})}>
              <PenSquare size={15} /> {tx(locale, "Compose", "رسالة جديدة")}
            </button>
            {folders.map((item) => (
              <button
                key={item.key}
                type="button"
                data-on={folder === item.key}
                onClick={() => {
                  setFolder(item.key);
                  setChecked([]);
                  setOpenId(null);
                }}
              >
                <item.icon size={15} />
                <span>{item.label}</span>
                {item.count ? <em data-hot={item.key === "inbox"}>{item.count}</em> : null}
              </button>
            ))}
            {mailConfig.imap.enabled ? null : <p className="ml-hint">{tx(locale, "Turn on IMAP in Settings to pull real messages.", "فعّل IMAP في الإعدادات لجلب الرسائل الحقيقية.")}</p>}
          </aside>

          <section className="ml-list">
            <div className="ml-tools">
              <input type="checkbox" checked={all} aria-label={tx(locale, "Select all", "تحديد الكل")} onChange={() => setChecked(all ? [] : rows.map((message) => message.id))} />
              {checked.length ? (
                <>
                  <button type="button" className="dk-btn" title={tx(locale, "Mark read", "تعليم كمقروء")} onClick={() => registry.updateMail(checked, { read: true })}>
                    <CheckCheck size={14} />
                  </button>
                  <button type="button" className="dk-btn" title={tx(locale, "Mark unread", "تعليم كغير مقروء")} onClick={() => registry.updateMail(checked, { read: false })}>
                    <MailOpen size={14} />
                  </button>
                  {folder === "trash" ? (
                    <button type="button" className="dk-btn" title={tx(locale, "Restore", "استعادة")} onClick={() => registry.updateMail(checked, { folder: "inbox" })}>
                      <RotateCcw size={14} />
                    </button>
                  ) : null}
                  <button type="button" className="dk-btn danger" title={tx(locale, "Delete", "حذف")} onClick={() => trash(checked)}>
                    <Trash2 size={14} />
                  </button>
                  <small>{tx(locale, `${checked.length} selected`, `${checked.length} محدد`)}</small>
                </>
              ) : (
                <>
                  {mailConfig.imap.enabled ? (
                    <button type="button" className="ml-tool" title={tx(locale, "Check mail", "تحقق من البريد")} disabled={syncing} onClick={sync}>
                      <RefreshCw size={15} className={syncing ? "ml-spin" : ""} />
                    </button>
                  ) : null}
                  <span className="ml-range">{rows.length ? tx(locale, `1–${rows.length} of ${rows.length}`, `1–${rows.length} من ${rows.length}`) : ""}</span>
                </>
              )}
            </div>
            <ul>
              {rows.map((message) => {
                const linked = message.caseId ? registry.allCases.find((item) => item.id === message.caseId) : undefined;
                const name = message.folder === "sent" ? `${tx(locale, "To", "إلى")}: ${message.to}` : message.fromName || message.from;
                return (
                  <li key={message.id} data-open={open?.id === message.id} data-unread={!message.read}>
                    <input
                      type="checkbox"
                      checked={checked.includes(message.id)}
                      aria-label={message.subject}
                      onChange={() => setChecked(checked.includes(message.id) ? checked.filter((id) => id !== message.id) : [...checked, message.id])}
                    />
                    <button type="button" className="ml-row" onClick={() => select(message)}>
                      <i className="ml-avatar">{initials(message.folder === "sent" ? message.to : message.fromName || message.from)}</i>
                      <span className="ml-row-main">
                        <span className="ml-row-top">
                          <b>{name}</b>
                          <time>{when(message.date, locale)}</time>
                        </span>
                        <span className="ml-subject">{message.subject}</span>
                        <span className="ml-snippet">{message.body.replace(/\s+/g, " ").slice(0, 110)}</span>
                        <span className="ml-tags">
                          {linked ? (
                            <em>
                              <Briefcase size={11} /> {linked.caseNumber}
                            </em>
                          ) : null}
                          {message.attachments.length ? (
                            <em>
                              <Paperclip size={11} /> {message.attachments.length}
                            </em>
                          ) : null}
                          {message.status === "simulated" ? <em className="ml-sim">{tx(locale, "Simulated", "محاكاة")}</em> : null}
                          {message.status === "failed" ? <em className="ml-fail">{tx(locale, "Failed", "فشل")}</em> : null}
                        </span>
                      </span>
                    </button>
                    <span className="ml-hover">
                      <button
                        type="button"
                        title={message.read ? tx(locale, "Mark unread", "تعليم كغير مقروء") : tx(locale, "Mark read", "تعليم كمقروء")}
                        onClick={() => registry.updateMail([message.id], { read: !message.read })}
                      >
                        {message.read ? <MailOpen size={15} /> : <CheckCheck size={15} />}
                      </button>
                      <button type="button" title={tx(locale, "Delete", "حذف")} onClick={() => trash([message.id])}>
                        <Trash2 size={15} />
                      </button>
                    </span>
                    <button
                      type="button"
                      className="ml-star"
                      data-on={message.starred}
                      aria-label={tx(locale, "Star", "تمييز")}
                      onClick={() => registry.updateMail([message.id], { starred: !message.starred })}
                    >
                      <Star size={14} />
                    </button>
                  </li>
                );
              })}
              {!rows.length ? <li className="ml-empty">{tx(locale, "No messages here.", "لا توجد رسائل هنا.")}</li> : null}
            </ul>
          </section>

          <section className="ml-read">
            {open ? (
              <article key={open.id}>
                <header className="ml-read-head">
                  <h2>{open.subject}</h2>
                  <div className="ml-actions">
                    <button type="button" className="dk-btn solid" onClick={() => reply(open, false)}>
                      <Reply size={14} /> {tx(locale, "Reply", "رد")}
                    </button>
                    <button type="button" className="dk-btn" onClick={() => reply(open, true)}>
                      <ReplyAll size={14} /> {tx(locale, "Reply all", "رد على الكل")}
                    </button>
                    <button type="button" className="dk-btn" onClick={() => forward(open)}>
                      <Forward size={14} /> {tx(locale, "Forward", "إعادة توجيه")}
                    </button>
                    <button type="button" className="dk-btn" title={tx(locale, "Mark unread", "تعليم كغير مقروء")} onClick={() => registry.updateMail([open.id], { read: false })}>
                      <MailOpen size={14} />
                    </button>
                    <button type="button" className="dk-btn danger" title={tx(locale, "Delete", "حذف")} onClick={() => trash([open.id])}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </header>
                <div className="ml-from">
                  <i className="ml-avatar">{initials(open.fromName || open.from)}</i>
                  <div>
                    <b>
                      {open.fromName} <span dir="ltr">&lt;{open.from}&gt;</span>
                    </b>
                    <small>
                      {tx(locale, "To", "إلى")} <span dir="ltr">{open.to}</span>
                      {open.cc ? (
                        <>
                          {" · "}
                          {tx(locale, "Cc", "نسخة")} <span dir="ltr">{open.cc}</span>
                        </>
                      ) : null}
                    </small>
                  </div>
                  <time>{new Date(open.date).toLocaleString(locale === "ar" ? "ar-AE" : "en-GB", { dateStyle: "medium", timeStyle: "short" })}</time>
                </div>
                {open.status === "simulated" ? (
                  <p className="ml-banner">
                    <AlertTriangle size={14} /> {tx(locale, "Simulated: recorded here but not delivered, because SMTP was not set up.", "محاكاة: سُجّلت هنا ولم تُسلَّم لعدم ضبط SMTP.")}
                  </p>
                ) : null}
                {open.status === "failed" ? (
                  <p className="ml-banner ml-bad">
                    <AlertTriangle size={14} /> {open.error ?? tx(locale, "Delivery failed.", "فشل التسليم.")}
                  </p>
                ) : null}
                <div className="ml-body">{open.body}</div>
                {open.attachments.length ? (
                  <div className="ml-attach">
                    {open.attachments.map((item) => (
                      <span key={item.name} className="ml-chip">
                        <Paperclip size={13} /> {item.name} <small>{formatBytes(item.size)}</small>
                      </span>
                    ))}
                  </div>
                ) : null}
                <footer className="ml-case">
                  <label className="st-field">
                    <span>{tx(locale, "Linked case", "القضية المرتبطة")}</span>
                    <select value={open.caseId} onChange={(event) => registry.updateMail([open.id], { caseId: event.target.value })}>
                      <option value="">{tx(locale, "Not linked", "غير مرتبطة")}</option>
                      {registry.cases.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.caseNumber} · {item.customer}
                        </option>
                      ))}
                    </select>
                  </label>
                  {file ? (
                    <div className="ml-case-card">
                      <div>
                        <b>{file.caseNumber}</b>
                        <small>
                          {file.customer} · {milestoneName[locale][file.milestone]}
                          {file.locked ? ` · ${tx(locale, "Closed", "مغلقة")}` : ""}
                        </small>
                      </div>
                      <div className="ml-actions">
                        <Link href={localePath(locale, `/workspace/matters/${file.id}`)} className="dk-btn">
                          <Briefcase size={14} /> {tx(locale, "Open case", "فتح القضية")}
                        </Link>
                        <button
                          type="button"
                          className="dk-btn"
                          onClick={() =>
                            registry.openCompose({
                              to: open.folder === "sent" ? open.to : open.from,
                              subject: `Re: ${stripPrefix(open.subject)}`,
                              caseId: file.id,
                              inReplyTo: open.messageId,
                              docs: caseDocuments(file).slice(-2, -1),
                              body: quote(open, locale),
                            })
                          }
                        >
                          <FileText size={14} /> {tx(locale, "Reply with document", "رد مع مستند")}
                        </button>
                        {registry.mayAdvance(file) ? (
                          <button type="button" className="dk-btn solid" onClick={() => askConfirm({ title: tx(locale, "Move to the next stage?", "الانتقال إلى المرحلة التالية؟"), body: tx(locale, `${file.caseNumber} moves one stage forward.`, `تتقدم ${file.caseNumber} مرحلة واحدة.`), yes: tx(locale, "Move on", "انتقل"), run: () => registry.advanceOne(file.id) })}>
                            {tx(locale, "Next stage", "المرحلة التالية")} <ArrowRight size={14} />
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ) : null}
                </footer>
              </article>
            ) : (
              <div className="ml-placeholder">
                <MailOpen size={30} />
                <p>{tx(locale, "Select a message to read it here.", "اختر رسالة لقراءتها هنا.")}</p>
              </div>
            )}
          </section>
        </div>
      </div>
      {dialog}
    </Shell>
  );
}
