"use client";

import { PLATFORM_BRAND } from "@/lib/brand";
import { at } from "@/lib/site";
import { useMemo, useState } from "react";
import { CalendarPlus, ChevronLeft, ChevronRight, Send } from "lucide-react";
import { Modal } from "@/components/admin/kit";
import { useLocale, useT } from "@/components/admin/i18n";
import { useRegistry, type ComposeDraft } from "@/components/admin/store";
import { smtpReady, type MailMessage } from "@/data/mail";
import { milestoneName, type HearingLine } from "@/data/registry";
import { localePath } from "@/lib/paths";
import { arbitratorBookings, daySlots, formatDay, formatWhen, startOfWeek, weekDays, type Slot } from "@/lib/slots";

const CODES: HearingLine["code"][] = ["hearing_1", "hearing_2", "hearing_3"];

async function sendInvite(registry: ReturnType<typeof useRegistry>, draft: ComposeDraft) {
  const smtp = registry.mailConfig.smtp;
  let status: MailMessage["status"] = "simulated";
  let messageId = `<sim-${Date.now().toString(36)}@sulh.local>`;
  let error: string | undefined;
  if (smtpReady(smtp)) {
    const response = await fetch(at("/api/mail/send"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ smtp, mail: { ...draft, attachments: [] } }),
    });
    const result = (await response.json().catch(() => ({ ok: false, error: "The mail server did not answer." }))) as { ok: boolean; error?: string; messageId?: string };
    status = result.ok ? "sent" : "failed";
    messageId = result.messageId ?? messageId;
    error = result.ok ? undefined : result.error;
  }
  registry.addMail({
    id: `m-${Date.now().toString(36)}`,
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
    attachments: [],
    status,
    messageId,
    inReplyTo: "",
    error,
  });
  if (draft.caseId && status !== "failed") registry.logActivity(draft.caseId, `Email ${status === "sent" ? "sent" : "recorded"} to ${draft.to}: ${draft.subject}`);
  return { status, error };
}

export function ScheduleDialog() {
  const registry = useRegistry();
  const locale = useLocale();
  const t = useT();
  const request = registry.booking;
  const file = registry.cases.find((item) => item.id === request?.caseId);
  const [code, setCode] = useState<HearingLine["code"]>(request?.code ?? "hearing_1");
  const [week, setWeek] = useState(() => startOfWeek(new Date(), registry.prefs.dataset));
  const [picked, setPicked] = useState<Date | null>(null);
  const [mode, setMode] = useState(file?.hearings.find((line) => line.code === code)?.mode || "Video");
  const [sending, setSending] = useState(false);

  const arbitrator = registry.users.find((user) => user.name === file?.arbitrator && user.role === "arbitrator");
  const days = useMemo(() => weekDays(week, registry.prefs.dataset), [week, registry.prefs.dataset]);
  const bookings = useMemo(
    () => (file ? arbitratorBookings(registry.cases, file.arbitrator, { caseId: file.id, code }) : []),
    [registry.cases, file, code],
  );
  const columns = useMemo(() => days.map((day) => daySlots(day, bookings)), [days, bookings]);

  if (!request || !file) return null;

  const sameSlot = (slot: Slot) => picked !== null && slot.start.getTime() === picked.getTime();
  const shiftWeek = (direction: number) => {
    const next = new Date(week);
    next.setDate(week.getDate() + direction * 7);
    setWeek(startOfWeek(next, registry.prefs.dataset));
    setPicked(null);
  };

  const invite = async () => {
    if (!picked) return;
    const when = formatWhen(picked);
    const sitting = milestoneName[locale][code];
    const url = `${window.location.origin}${localePath(locale, `/workspace/hearings/${file.id}/${code}`)}`;
    const body = [
      `Dear ${file.customer} and ${file.arbitrator || "the arbitrator"},`,
      "",
      `${sitting} in case ${file.caseNumber} is scheduled for ${when} (${mode}).`,
      `Arbitrator: ${file.arbitrator || "—"}`,
      `Respondent: ${file.customer}`,
      "",
      `Join the hearing: ${url}`,
      "",
      "Regards,",
      registry.viewer?.name || `${PLATFORM_BRAND} Registry`,
    ].join("\n");
    setSending(true);
    try {
      registry.scheduleHearing(file.id, code, when, mode);
      const result = await sendInvite(registry, {
        to: file.email,
        cc: arbitrator?.email ?? "",
        subject: `${sitting} scheduled | ${file.caseNumber}`,
        body,
        caseId: file.id,
        inReplyTo: "",
        docs: [],
      });
      registry.notify(
        result.status === "sent"
          ? t(`Invitation sent to ${file.customer} and ${file.arbitrator}.`, `أُرسلت الدعوة إلى ${file.customer} و${file.arbitrator}.`)
          : t(
              `Hearing listed for ${when}. The invitation is in Sent; add SMTP in Settings to deliver it.`,
              `أُدرجت الجلسة في ${when}. الدعوة في المرسلة؛ أضف SMTP من الإعدادات لإرسالها.`,
            ),
      );
      registry.closeBooking();
    } catch {
      registry.notify(t("The invitation could not be prepared.", "تعذّر تجهيز الدعوة."));
      setSending(false);
    }
  };

  return (
    <Modal
      title={t("Schedule hearing", "جدولة الجلسة")}
      subtitle={
        file.arbitrator
          ? t(
              `Open hours for ${file.arbitrator}. Listed sittings are busy. Pick a free hour, then the customer and arbitrator are invited.`,
              `ساعات ${file.arbitrator} المتاحة. الجلسات المدرجة مشغولة. اختر ساعة فارغة لتصل الدعوة إلى العميل والمحكّم.`,
            )
          : t("Appoint an arbitrator before scheduling a sitting.", "عيّن محكّماً قبل جدولة الجلسة.")
      }
      onClose={registry.closeBooking}
      size="lg"
      footer={
        <>
          <span className="sch-picked">
            {picked ? `${formatWhen(picked)} · ${mode}` : t("Select a free slot", "اختر وقتاً متاحاً")}
          </span>
          <button type="button" className="dk-btn" onClick={registry.closeBooking}>
            {t("Cancel", "إلغاء")}
          </button>
          <button type="button" className="dk-btn solid" disabled={!picked || !file.arbitrator || sending} onClick={invite}>
            <Send size={14} /> {sending ? t("Sending…", "جارٍ الإرسال…") : t("Send invitations", "إرسال الدعوات")}
          </button>
        </>
      }
    >
      <div className="sch">
      <div className="sch-bar">
        <label>
          {t("Sitting", "الجلسة")}
          <select
            value={code}
            onChange={(event) => {
              const next = event.target.value as HearingLine["code"];
              setCode(next);
              setMode(file.hearings.find((line) => line.code === next)?.mode || "Video");
              setPicked(null);
            }}
          >
            {CODES.map((item) => (
              <option key={item} value={item}>
                {milestoneName[locale][item]}
                {file.hearings.find((line) => line.code === item)?.when ? ` · ${file.hearings.find((line) => line.code === item)?.when}` : ""}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Mode", "النمط")}
          <select value={mode} onChange={(event) => setMode(event.target.value)}>
            <option value="Video">{t("Video", "مرئي")}</option>
            <option value="In person">{t("In person", "حضوري")}</option>
          </select>
        </label>
        <div className="sch-week">
          <button type="button" className="dk-btn" onClick={() => shiftWeek(-1)} aria-label={t("Previous week", "الأسبوع السابق")}>
            <ChevronLeft size={14} />
          </button>
          <b>
            {formatDay(days[0])} – {formatDay(days[days.length - 1])}
          </b>
          <button type="button" className="dk-btn" onClick={() => shiftWeek(1)} aria-label={t("Next week", "الأسبوع التالي")}>
            <ChevronRight size={14} />
          </button>
        </div>
      </div>
      {file.arbitrator ? (
        <div className="sch-board">
          <div className="sch-grid" role="grid" aria-label={t("Available slots", "الأوقات المتاحة")}>
            <span />
            {days.map((day) => {
              const today = day.toDateString() === new Date().toDateString();
              return (
                <b key={day.toISOString()} className="sch-head" data-today={today}>
                  <small>{day.toLocaleDateString("en-GB", { weekday: "short" })}</small>
                  {day.getDate()} {day.toLocaleDateString("en-GB", { month: "short" })}
                </b>
              );
            })}
            {columns[0]?.map((slot, row) => (
              <span key={slot.start.toISOString()} className="sch-row">
                <span className="sch-time">{formatWhen(slot.start).split(", ")[1]}</span>
                {columns.map((column) => {
                  const cell = column[row];
                  return (
                    <button
                      key={cell.start.toISOString()}
                      type="button"
                      className="sch-slot"
                      data-state={cell.state}
                      data-on={sameSlot(cell)}
                      disabled={cell.state !== "free"}
                      title={cell.busy ? `${cell.busy.caseNumber} · ${cell.busy.customer}` : cell.state === "past" ? t("Past", "مضى") : t("Free", "متاح")}
                      onClick={() => setPicked(cell.start)}
                    >
                      {cell.state === "busy" ? cell.busy?.caseNumber.split("/").at(-1) : ""}
                    </button>
                  );
                })}
              </span>
            ))}
          </div>
          <div className="sch-legend">
            <span data-state="free">{t("Free", "متاح")}</span>
            <span data-state="busy">{t("Busy", "مشغول")}</span>
            <span data-state="past">{t("Past", "مضى")}</span>
          </div>
        </div>
      ) : (
        <p className="sch-empty">
          <CalendarPlus size={18} /> {t("This case has no arbitrator yet.", "لا يوجد محكّم لهذه القضية بعد.")}
        </p>
      )}
      <p className="sch-note">
        {t(
          `The invitation goes to ${file.email || "the customer"}${arbitrator?.email ? ` and ${arbitrator.email}` : ""}, with the time and the join link.`,
          `تصل الدعوة إلى ${file.email || "العميل"}${arbitrator?.email ? ` و${arbitrator.email}` : ""} مع الموعد ورابط الانضمام.`,
        )}
      </p>
      </div>
    </Modal>
  );
}
