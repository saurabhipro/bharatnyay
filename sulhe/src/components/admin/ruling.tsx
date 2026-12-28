"use client";

import { PLATFORM_BRAND } from "@/lib/brand";
import { at } from "@/lib/site";
import { useState } from "react";
import { Award, Scale, Send } from "lucide-react";
import { orderTemplate } from "@/components/admin/bench";
import { useLocale, useT } from "@/components/admin/i18n";
import { Modal } from "@/components/admin/kit";
import { useRegistry } from "@/components/admin/store";
import { smtpReady, type MailMessage } from "@/data/mail";
import { milestoneName, type MilestoneCode } from "@/data/registry";

const NEXT: Partial<Record<MilestoneCode, MilestoneCode>> = {
  hearing_1: "hearing_2",
  hearing_2: "hearing_3",
};

export function RulingDialog() {
  const registry = useRegistry();
  const locale = useLocale();
  const t = useT();
  const file = registry.cases.find((item) => item.id === registry.ruling?.caseId);
  const hearing = file?.milestone.startsWith("hearing") ? file.milestone : null;
  const [kind, setKind] = useState<"interim" | "award" | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  if (!registry.ruling || !file || !hearing) return null;

  const sitting = milestoneName[locale][hearing];
  const follow = NEXT[hearing];
  const nextName = follow ? milestoneName[locale][follow] : "";

  function choose(nextKind: "interim" | "award") {
    setKind(nextKind);
    setText(orderTemplate(file!, nextKind, locale));
  }

  async function send() {
    if (!kind || !text.trim() || sending) return;
    setSending(true);
    const arbitrator = registry.users.find((user) => user.name === file!.arbitrator && user.role === "arbitrator");
    const title = kind === "award" ? t("Final award", "الحكم النهائي") : t("Interim order", "أمر مؤقت");
    const smtp = registry.mailConfig.smtp;
    let status: MailMessage["status"] = "simulated";
    let messageId = `<sim-${Date.now().toString(36)}@sulh.local>`;
    let error: string | undefined;
    const draft = {
      to: file!.email,
      cc: arbitrator?.email ?? "",
      subject: `${title} | ${file!.caseNumber}`,
      body: [`Dear ${file!.customer},`, "", `${title} in ${file!.caseNumber}, passed at ${sitting}.`, "", text.trim(), "", "Regards,", registry.viewer?.name || `${PLATFORM_BRAND} Registry`].join("\n"),
    };
    try {
      if (smtpReady(smtp)) {
        const response = await fetch(at("/api/mail/send"), {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ smtp, mail: { ...draft, attachments: [], inReplyTo: "", docs: [] } }),
        });
        const result = (await response.json().catch(() => ({ ok: false }))) as { ok: boolean; error?: string; messageId?: string };
        status = result.ok ? "sent" : "failed";
        messageId = result.messageId ?? messageId;
        error = result.ok ? undefined : result.error;
      }
      if (status === "failed") {
        registry.notify(error || t("The order could not be sent.", "تعذر إرسال الأمر."));
        return;
      }
      registry.addMail({
        id: `m-${Date.now().toString(36)}`,
        folder: "sent",
        from: smtp.fromEmail || smtp.user || registry.viewer?.email || "",
        fromName: registry.viewer?.name || smtp.fromName,
        to: draft.to,
        cc: draft.cc,
        subject: draft.subject,
        body: draft.body,
        date: new Date().toISOString(),
        read: true,
        starred: false,
        caseId: file!.id,
        attachments: [],
        status,
        messageId,
        inReplyTo: "",
        error,
      });
      registry.finishHearing(file!.id, kind, text);
    } finally {
      setSending(false);
    }
  }

  return (
    <Modal
      size="lg"
      title={t(`After ${sitting}`, `بعد ${sitting}`)}
      subtitle={
        kind
          ? kind === "award"
            ? t("Edit the award, then send it. The case closes and no further hearing is opened.", "عدّل الحكم ثم أرسله. تُغلق القضية ولا تُفتح جلسة أخرى.")
            : nextName
              ? t(`Edit the order, then send it. ${nextName} can be listed once it has been sent.`, `عدّل الأمر ثم أرسله. يمكن إدراج ${nextName} بعد إرساله.`)
              : t("Edit the order, then send it to the parties.", "عدّل الأمر ثم أرسله إلى الأطراف.")
          : t("Pass an interim order and send it to the parties, or pass the award directly from this hearing.", "أصدر أمراً مؤقتاً وأرسله إلى الأطراف، أو أصدر الحكم مباشرة من هذه الجلسة.")
      }
      onClose={() => registry.closeRuling()}
      footer={
        kind ? (
          <>
            <button type="button" className="dk-btn" onClick={() => setKind(null)} disabled={sending}>
              {t("Back", "رجوع")}
            </button>
            <button type="button" className="dk-btn solid" disabled={!text.trim() || sending} onClick={() => void send()}>
              <Send size={14} />
              {kind === "award" ? t("Send award", "إرسال الحكم") : t("Send order", "إرسال الأمر")}
            </button>
          </>
        ) : null
      }
    >
      {kind ? (
        <textarea className="mk-order" value={text} onChange={(event) => setText(event.target.value)} dir="auto" spellCheck />
      ) : (
        <div className="mk-choice">
          <button type="button" onClick={() => choose("interim")}>
            <Scale size={18} />
            <span>
              <strong>{t("Interim order", "أمر مؤقت")}</strong>
              <em>
                {nextName
                  ? t(`Create the order and send it to the parties. ${nextName} opens only after it is sent.`, `أنشئ الأمر وأرسله إلى الأطراف. تُفتح ${nextName} فقط بعد إرساله.`)
                  : t("Create the order and send it to the parties.", "أنشئ الأمر وأرسله إلى الأطراف.")}
              </em>
            </span>
          </button>
          <button type="button" onClick={() => choose("award")}>
            <Award size={18} />
            <span>
              <strong>{t("Award", "الحكم")}</strong>
              <em>{t("Pass the award now. The case closes from this hearing.", "أصدر الحكم الآن. تُغلق القضية من هذه الجلسة.")}</em>
            </span>
          </button>
        </div>
      )}
    </Modal>
  );
}
