"use client";

import { at } from "@/lib/site";
import { useState } from "react";
import { CircleCheck, CircleX, Inbox, Mail, RefreshCw, Save, Send } from "lucide-react";
import { useRegistry } from "@/components/admin/store";
import type { ImapConfig, MailConfig, MailMessage, SmtpConfig } from "@/data/mail";
import type { Locale } from "@/lib/paths";

type Result = { ok: boolean; text: string } | null;

function tx(locale: Locale, en: string, ar: string) {
  return locale === "ar" ? ar : en;
}

async function post<T>(url: string, body: unknown): Promise<T & { ok: boolean; error?: string }> {
  const response = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return response.json().catch(() => ({ ok: false, error: `Server answered ${response.status}.` }));
}

export function MailSettings({ locale }: { locale: Locale }) {
  const registry = useRegistry();
  const [config, setConfig] = useState<MailConfig>(registry.mailConfig);
  const [testTo, setTestTo] = useState(registry.viewer?.email ?? "");
  const [busy, setBusy] = useState<"smtp" | "imap" | null>(null);
  const [smtpResult, setSmtpResult] = useState<Result>(null);
  const [imapResult, setImapResult] = useState<Result>(null);

  const dirty = JSON.stringify(config) !== JSON.stringify(registry.mailConfig);
  const smtp = (patch: Partial<SmtpConfig>) => setConfig((prev) => ({ ...prev, smtp: { ...prev.smtp, ...patch } }));
  const imap = (patch: Partial<ImapConfig>) => setConfig((prev) => ({ ...prev, imap: { ...prev.imap, ...patch } }));

  const save = () => {
    registry.saveMailConfig(config);
    registry.notify(tx(locale, "Mail settings saved.", "تم حفظ إعدادات البريد."));
  };

  const testSmtp = async () => {
    setBusy("smtp");
    setSmtpResult(null);
    try {
      const result = await post<{ messageId?: string }>(at("/api/mail/test"), { smtp: config.smtp, to: testTo });
      setSmtpResult(
        result.ok
          ? { ok: true, text: tx(locale, `Test email sent to ${testTo}. Check that inbox.`, `أُرسلت رسالة تجريبية إلى ${testTo}.`) }
          : { ok: false, text: result.error || tx(locale, "Sending failed.", "فشل الإرسال.") },
      );
    } catch {
      setSmtpResult({ ok: false, text: tx(locale, "Could not reach the server.", "تعذّر الوصول إلى الخادم.") });
    }
    setBusy(null);
  };

  const testImap = async () => {
    setBusy("imap");
    setImapResult(null);
    try {
      const result = await post<{ messages?: MailMessage[] }>(at("/api/mail/inbox"), { imap: config.imap, limit: 10 });
      if (result.ok) {
        const added = registry.mergeInbox(result.messages ?? []);
        setImapResult({
          ok: true,
          text: tx(locale, `Connected. Read ${result.messages?.length ?? 0} messages, ${added} new.`, `تم الاتصال. قُرئت ${result.messages?.length ?? 0} رسائل، منها ${added} جديدة.`),
        });
      } else {
        setImapResult({ ok: false, text: result.error || tx(locale, "Connection failed.", "فشل الاتصال.") });
      }
    } catch {
      setImapResult({ ok: false, text: tx(locale, "Could not reach the server.", "تعذّر الوصول إلى الخادم.") });
    }
    setBusy(null);
  };

  return (
    <section className="pf-card pf-wide" id="mail">
      <header>
        <i>
          <Mail size={16} />
        </i>
        <div>
          <b>{tx(locale, "Email (SMTP & IMAP)", "البريد الإلكتروني (SMTP و IMAP)")}</b>
          <small>
            {tx(
              locale,
              "SMTP sends notices and replies. IMAP pulls incoming mail into the Inbox. Without SMTP, sends are recorded as simulated.",
              "يرسل SMTP الإشعارات والردود، ويجلب IMAP البريد الوارد. بدون SMTP تُسجَّل الرسائل كمحاكاة.",
            )}
          </small>
        </div>
        <button type="button" className="dk-btn solid" style={{ marginInlineStart: "auto" }} disabled={!dirty} onClick={save}>
          <Save size={14} /> {tx(locale, "Save", "حفظ")}
        </button>
      </header>
      <div className="pf-body ms-grid">
        <fieldset className="ms-set">
          <legend>
            <Send size={14} /> {tx(locale, "Outgoing — SMTP", "الصادر — SMTP")}
          </legend>
          <div className="ms-fields">
            <label className="st-field ms-wide">
              <span>{tx(locale, "Host", "الخادم")}</span>
              <input value={config.smtp.host} placeholder="smtp.example.com" onChange={(event) => smtp({ host: event.target.value.trim() })} />
            </label>
            <label className="st-field">
              <span>{tx(locale, "Port", "المنفذ")}</span>
              <input type="number" value={config.smtp.port} onChange={(event) => smtp({ port: Number(event.target.value) || 0 })} />
            </label>
            <label className="st-field">
              <span>{tx(locale, "Security", "الأمان")}</span>
              <select
                value={config.smtp.security}
                onChange={(event) => {
                  const security = event.target.value as SmtpConfig["security"];
                  smtp({ security, port: security === "ssl" ? 465 : security === "starttls" ? 587 : 25 });
                }}
              >
                <option value="starttls">STARTTLS (587)</option>
                <option value="ssl">SSL/TLS (465)</option>
                <option value="none">{tx(locale, "None (25)", "بدون (25)")}</option>
              </select>
            </label>
            <label className="st-field">
              <span>{tx(locale, "Username", "اسم المستخدم")}</span>
              <input value={config.smtp.user} autoComplete="off" onChange={(event) => smtp({ user: event.target.value.trim() })} />
            </label>
            <label className="st-field">
              <span>{tx(locale, "Password / app password", "كلمة المرور")}</span>
              <input type="password" value={config.smtp.pass} autoComplete="new-password" onChange={(event) => smtp({ pass: event.target.value })} />
            </label>
            <label className="st-field">
              <span>{tx(locale, "From name", "اسم المرسل")}</span>
              <input value={config.smtp.fromName} onChange={(event) => smtp({ fromName: event.target.value })} />
            </label>
            <label className="st-field">
              <span>{tx(locale, "From email", "بريد المرسل")}</span>
              <input type="email" value={config.smtp.fromEmail} placeholder="registry@example.com" onChange={(event) => smtp({ fromEmail: event.target.value.trim() })} />
            </label>
            <label className="st-field ms-wide">
              <span>{tx(locale, "Reply-to (optional)", "الرد إلى (اختياري)")}</span>
              <input type="email" value={config.smtp.replyTo} onChange={(event) => smtp({ replyTo: event.target.value.trim() })} />
            </label>
          </div>
          <div className="ms-test">
            <label className="st-field">
              <span>{tx(locale, "Send a test email to", "أرسل رسالة تجريبية إلى")}</span>
              <input type="email" value={testTo} onChange={(event) => setTestTo(event.target.value.trim())} />
            </label>
            <button type="button" className="dk-btn" disabled={busy !== null || !config.smtp.host || !testTo} onClick={testSmtp}>
              {busy === "smtp" ? <RefreshCw size={14} className="ml-spin" /> : <Send size={14} />} {tx(locale, "Send test", "إرسال تجربة")}
            </button>
          </div>
          {smtpResult ? (
            <p className="ms-result" data-ok={smtpResult.ok}>
              {smtpResult.ok ? <CircleCheck size={14} /> : <CircleX size={14} />} {smtpResult.text}
            </p>
          ) : null}
        </fieldset>

        <fieldset className="ms-set">
          <legend>
            <Inbox size={14} /> {tx(locale, "Incoming — IMAP", "الوارد — IMAP")}
          </legend>
          <label className="ms-toggle">
            <input type="checkbox" checked={config.imap.enabled} onChange={(event) => imap({ enabled: event.target.checked })} />
            <span>{tx(locale, "Pull incoming mail into the Inbox", "اجلب البريد الوارد إلى صندوق الوارد")}</span>
          </label>
          <div className="ms-fields" data-off={!config.imap.enabled}>
            <label className="st-field ms-wide">
              <span>{tx(locale, "Host", "الخادم")}</span>
              <input value={config.imap.host} placeholder="imap.example.com" onChange={(event) => imap({ host: event.target.value.trim() })} />
            </label>
            <label className="st-field">
              <span>{tx(locale, "Port", "المنفذ")}</span>
              <input type="number" value={config.imap.port} onChange={(event) => imap({ port: Number(event.target.value) || 0 })} />
            </label>
            <label className="st-field">
              <span>{tx(locale, "Security", "الأمان")}</span>
              <select value={config.imap.secure ? "ssl" : "none"} onChange={(event) => imap({ secure: event.target.value === "ssl", port: event.target.value === "ssl" ? 993 : 143 })}>
                <option value="ssl">SSL/TLS (993)</option>
                <option value="none">{tx(locale, "STARTTLS / none (143)", "STARTTLS / بدون (143)")}</option>
              </select>
            </label>
            <label className="st-field">
              <span>{tx(locale, "Username", "اسم المستخدم")}</span>
              <input value={config.imap.user} autoComplete="off" onChange={(event) => imap({ user: event.target.value.trim() })} />
            </label>
            <label className="st-field">
              <span>{tx(locale, "Password / app password", "كلمة المرور")}</span>
              <input type="password" value={config.imap.pass} autoComplete="new-password" onChange={(event) => imap({ pass: event.target.value })} />
            </label>
          </div>
          <div className="ms-test">
            <button
              type="button"
              className="dk-btn"
              disabled={busy !== null || !config.imap.host}
              onClick={testImap}
            >
              {busy === "imap" ? <RefreshCw size={14} className="ml-spin" /> : <Inbox size={14} />} {tx(locale, "Test connection & fetch", "اختبار الاتصال والجلب")}
            </button>
          </div>
          {imapResult ? (
            <p className="ms-result" data-ok={imapResult.ok}>
              {imapResult.ok ? <CircleCheck size={14} /> : <CircleX size={14} />} {imapResult.text}
            </p>
          ) : null}
        </fieldset>
        <p className="ms-note">
          {tx(
            locale,
            "Demo build: credentials are kept in this browser's storage and passed to the server only when sending or fetching. Use an app password, not your main one.",
            "نسخة تجريبية: تُحفظ بيانات الدخول في هذا المتصفح وتُرسل إلى الخادم فقط عند الإرسال أو الجلب. استخدم كلمة مرور تطبيق.",
          )}
        </p>
      </div>
    </section>
  );
}
