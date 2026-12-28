"use client";

import { useState } from "react";
import { Bell, FileText, ListTodo, Mail, Phone, Send } from "lucide-react";
import { Modal } from "@/components/admin/kit";
import { useLocale, useT } from "@/components/admin/i18n";
import { useRegistry } from "@/components/admin/store";
import { localDay, type ActivityType } from "@/data/chat";

const TASK_TYPES = ["followup", "call", "email", "document", "todo"] as const satisfies readonly ActivityType[];

const labels: Record<"en" | "ar", Record<(typeof TASK_TYPES)[number], string>> = {
  en: { followup: "Follow-up", call: "Call", email: "Email", document: "Document", todo: "To-do" },
  ar: { followup: "متابعة", call: "اتصال", email: "بريد", document: "مستند", todo: "مهمة" },
};

const icons = { followup: Bell, call: Phone, email: Mail, document: FileText, todo: ListTodo };

export function TaskDialog() {
  const registry = useRegistry();
  const locale = useLocale();
  const t = useT();
  const request = registry.tasking;
  const [caseId, setCaseId] = useState(request?.caseId || registry.cases[0]?.id || "");
  const [type, setType] = useState<(typeof TASK_TYPES)[number]>("followup");
  const [summary, setSummary] = useState("");
  const [due, setDue] = useState(request?.due || localDay(1));
  const [assignee, setAssignee] = useState(registry.me);
  const [note, setNote] = useState("");
  const file = registry.cases.find((item) => item.id === caseId);

  if (!request) return null;

  const save = () => {
    if (!file) return;
    const title = summary.trim() || `${labels.en[type]} — ${file.caseNumber}`;
    registry.scheduleActivity({ caseId: file.id, type, summary: title, note: note.trim(), due, assignee });
    registry.notify(t(`Task added on ${file.caseNumber}.`, `أُضيفت مهمة على ${file.caseNumber}.`));
    registry.closeTask();
  };

  return (
    <Modal
      title={t("Add task", "إضافة مهمة")}
      subtitle={t("A follow-up, call, or to-do on this case. It shows on the case and on the dashboard calendar.", "متابعة أو اتصال أو مهمة على هذه القضية. تظهر في القضية وفي تقويم اللوحة.")}
      onClose={registry.closeTask}
      footer={
        <>
          <button type="button" className="dk-btn" onClick={registry.closeTask}>
            {t("Cancel", "إلغاء")}
          </button>
          <button type="button" className="dk-btn solid" disabled={!file || !due} onClick={save}>
            <Send size={14} /> {t("Save task", "حفظ المهمة")}
          </button>
        </>
      }
    >
      <form
        className="task-form"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <label>
          {t("Case", "القضية")}
          <select value={caseId} onChange={(event) => setCaseId(event.target.value)}>
            {registry.cases.map((item) => (
              <option key={item.id} value={item.id}>
                {item.caseNumber} · {item.customer}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Due", "الاستحقاق")}
          <input type="date" required value={due} onChange={(event) => setDue(event.target.value)} />
        </label>
        <fieldset>
          <legend>{t("Type", "النوع")}</legend>
          <div className="task-types">
            {TASK_TYPES.map((key) => {
              const Icon = icons[key];
              return (
                <button key={key} type="button" data-on={type === key} onClick={() => setType(key)}>
                  <Icon size={14} /> {labels[locale][key]}
                </button>
              );
            })}
          </div>
        </fieldset>
        <label className="wide">
          {t("Summary", "الملخص")}
          <input value={summary} onChange={(event) => setSummary(event.target.value)} placeholder={file ? `${labels[locale][type]} — ${file.customer}` : ""} />
        </label>
        <label>
          {t("Assigned to", "مسند إلى")}
          <select value={assignee} onChange={(event) => setAssignee(event.target.value)}>
            {registry.users
              .filter((user) => user.active && user.role !== "customer")
              .map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name}
                </option>
              ))}
          </select>
        </label>
        <label className="wide">
          {t("Note", "ملاحظة")}
          <textarea rows={3} value={note} onChange={(event) => setNote(event.target.value)} placeholder={t("What should happen on this follow-up?", "ماذا ينبغي أن يحدث في هذه المتابعة؟")} />
        </label>
      </form>
    </Modal>
  );
}
