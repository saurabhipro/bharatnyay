"use client";

import { useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  Bell,
  CalendarClock,
  Check,
  ChevronDown,
  FileText,
  Gavel,
  Info,
  ListTodo,
  Mail,
  Paperclip,
  Phone,
  Search,
  Smile,
  StickyNote,
  UserPlus,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { Attachment, Avatar } from "@/components/admin/chat";
import { JoinMenu } from "@/components/admin/join";
import { useRegistry } from "@/components/admin/store";
import Link from "next/link";
import { ACTIVITY_TYPES, chatId, localDay, type ActivityType, type ChatFile, type HearingCode, type PlannedActivity } from "@/data/chat";
import type { User } from "@/data/masters";
import type { CaseFile } from "@/data/registry";
import { formatBytes, MAX_FILE, putBlob } from "@/lib/blobs";
import type { Locale } from "@/lib/paths";

function tx(locale: Locale, en: string, ar: string) {
  return locale === "ar" ? ar : en;
}

type Mode = "message" | "note" | "activity" | null;

const typeIcon: Record<ActivityType, LucideIcon> = { followup: Bell, hearing: Gavel, call: Phone, email: Mail, document: FileText, todo: ListTodo };
const typeName: Record<"en" | "ar", Record<ActivityType, string>> = {
  en: { followup: "Follow-up", hearing: "Hearing", call: "Call", email: "Email", document: "Document", todo: "To-do" },
  ar: { followup: "متابعة", hearing: "جلسة", call: "اتصال", email: "بريد", document: "مستند", todo: "مهمة" },
};
const EMOJI = ["👍", "🙏", "✅", "📎", "📅", "⚖️", "👀", "🎉"];

type Entry = { key: string; at: Date | null; timed: boolean; whenText: string; kind: "message" | "note" | "log"; author?: User; text: string; files: ChatFile[] };

function daysUntil(due: string) {
  const [y, m, d] = due.split("-").map(Number);
  const today = new Date();
  return Math.round((new Date(y, m - 1, d).getTime() - new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()) / 86_400_000);
}

function parseWhen(text: string, at?: string) {
  const date = new Date(at ?? text);
  return Number.isNaN(date.getTime()) ? null : date;
}

function dayLabel(date: Date | null, locale: Locale) {
  if (!date) return tx(locale, "Undated", "بلا تاريخ");
  const diff = daysUntil(localDay(0, date));
  if (diff === 0) return tx(locale, "Today", "اليوم");
  if (diff === -1) return tx(locale, "Yesterday", "أمس");
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-AE" : "en-GB", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

function clock(date: Date | null, fallback: string, locale: Locale) {
  if (!date) return fallback;
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-AE" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(date);
}

function PlannedItem({ item, locale, users, joinable }: { item: PlannedActivity; locale: Locale; users: Map<string, User>; joinable: HearingCode | null }) {
  const { finishActivity, rescheduleActivity, cancelActivity } = useRegistry();
  const [action, setAction] = useState<"done" | "move" | null>(null);
  const [feedback, setFeedback] = useState("");
  const left = daysUntil(item.due);
  const state = left < 0 ? "late" : left === 0 ? "today" : "soon";
  const Icon = typeIcon[item.type];
  const due =
    left < 0
      ? tx(locale, `${-left} day${left === -1 ? "" : "s"} overdue:`, `متأخر ${-left} يوم:`)
      : left === 0
        ? tx(locale, "Today:", "اليوم:")
        : left === 1
          ? tx(locale, "Tomorrow:", "غداً:")
          : tx(locale, `Due in ${left} days:`, `بعد ${left} أيام:`);
  const assignee = users.get(item.assignee);

  return (
    <li className="ct-plan" data-state={state}>
      <span className="ct-who">
        <Avatar user={assignee} size={36} />
        <i className="ct-badge">
          <Icon size={11} />
        </i>
      </span>
      <div>
        <p>
          <b className="ct-due">{due}</b> <strong>“{item.summary}”</strong>{" "}
          <span className="ct-for">
            {tx(locale, "for", "لـ")} {assignee?.name ?? item.assignee}
          </span>
          {item.note ? (
            <span className="ct-info" title={item.note}>
              <Info size={13} />
            </span>
          ) : null}
        </p>
        {item.note ? <p className="ct-note">{item.note}</p> : null}
        {action === "done" ? (
          <form
            className="ct-inline"
            onSubmit={(event) => {
              event.preventDefault();
              finishActivity(item.id, feedback);
            }}
          >
            <textarea rows={2} autoFocus value={feedback} onChange={(event) => setFeedback(event.target.value)} placeholder={tx(locale, "Write feedback (optional)", "اكتب ملاحظة (اختياري)")} />
            <div>
              <button type="submit" className="dk-btn solid">
                {tx(locale, "Done", "تم")}
              </button>
              <button type="button" className="dk-btn" onClick={() => setAction(null)}>
                {tx(locale, "Discard", "تجاهل")}
              </button>
            </div>
          </form>
        ) : action === "move" ? (
          <div className="ct-inline">
            <input
              type="date"
              autoFocus
              defaultValue={item.due}
              onChange={(event) => {
                if (!event.target.value) return;
                rescheduleActivity(item.id, event.target.value);
                setAction(null);
              }}
            />
            <div>
              <button type="button" className="dk-btn" onClick={() => setAction(null)}>
                {tx(locale, "Close", "إغلاق")}
              </button>
            </div>
          </div>
        ) : (
          <div className="ct-actions">
            {item.type === "hearing" && joinable ? (
              <JoinMenu locale={locale} caseId={item.caseId} code={joinable} quiet />
            ) : null}
            <button type="button" onClick={() => setAction("done")}>
              <Check size={14} /> {tx(locale, "Mark Done", "تم الإنجاز")}
            </button>
            <button type="button" onClick={() => setAction("move")}>
              <CalendarClock size={14} /> {tx(locale, "Reschedule", "إعادة جدولة")}
            </button>
            <button type="button" onClick={() => cancelActivity(item.id)}>
              <X size={14} /> {tx(locale, "Cancel", "إلغاء")}
            </button>
          </div>
        )}
      </div>
    </li>
  );
}

function ScheduleForm({ file, locale, onClose }: { file: CaseFile; locale: Locale; onClose: () => void }) {
  const { users, me, scheduleActivity } = useRegistry();
  const [type, setType] = useState<ActivityType>("todo");
  const [summary, setSummary] = useState("");
  const [due, setDue] = useState(localDay(3));
  const [assignee, setAssignee] = useState(me);
  const [note, setNote] = useState("");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    scheduleActivity({ caseId: file.id, type, summary: summary.trim() || `${typeName.en[type]} — ${file.caseNumber}`, note: note.trim(), due, assignee });
    onClose();
  };

  return (
    <form className="ct-schedule" onSubmit={submit}>
      <label>
        <span>{tx(locale, "Activity type", "نوع النشاط")}</span>
        <select value={type} onChange={(event) => setType(event.target.value as ActivityType)}>
          {ACTIVITY_TYPES.map((key) => (
            <option key={key} value={key}>
              {typeName[locale][key]}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>{tx(locale, "Due date", "تاريخ الاستحقاق")}</span>
        <input type="date" value={due} required onChange={(event) => setDue(event.target.value)} />
      </label>
      <label className="wide">
        <span>{tx(locale, "Summary", "الملخص")}</span>
        <input value={summary} onChange={(event) => setSummary(event.target.value)} placeholder={`${typeName[locale][type]} — ${file.caseNumber}`} />
      </label>
      <label>
        <span>{tx(locale, "Assigned to", "مسند إلى")}</span>
        <select value={assignee} onChange={(event) => setAssignee(event.target.value)}>
          {users
            .filter((user) => user.active)
            .map((user) => (
              <option key={user.id} value={user.id}>
                {user.name}
              </option>
            ))}
        </select>
      </label>
      <label className="wide">
        <span>{tx(locale, "Note", "ملاحظة")}</span>
        <textarea rows={2} value={note} onChange={(event) => setNote(event.target.value)} />
      </label>
      <div className="wide ct-row">
        <button type="submit" className="dk-btn solid">
          {tx(locale, "Schedule", "جدولة")}
        </button>
        <button type="button" className="dk-btn" onClick={onClose}>
          {tx(locale, "Discard", "تجاهل")}
        </button>
      </div>
    </form>
  );
}

export function CaseChatter({ file, locale }: { file: CaseFile; locale: Locale }) {
  const registry = useRegistry();
  const { users, me, activities, caseThread, postToCase, followCase, notify } = registry;
  const thread = caseThread(file.id);
  const followers = useMemo(() => thread?.members ?? [], [thread]);
  const following = followers.includes(me);
  const byId = useMemo(() => new Map(users.map((user) => [user.id, user])), [users]);
  const recipients = followers.filter((id) => id !== me).map((id) => byId.get(id)?.name ?? id);

  const [mode, setMode] = useState<Mode>(null);
  const [text, setText] = useState("");
  const [pending, setPending] = useState<File[]>([]);
  const [emoji, setEmoji] = useState(false);
  const [panel, setPanel] = useState<"followers" | "files" | null>(null);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const [planOpen, setPlanOpen] = useState(true);
  const [adding, setAdding] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLTextAreaElement>(null);

  const planned = activities.filter((item) => item.caseId === file.id).sort((a, b) => a.due.localeCompare(b.due));
  const threadFiles = (thread?.messages ?? []).flatMap((message) => message.files);

  const entries = useMemo(() => {
    const list: Entry[] = [
      ...(thread?.messages ?? []).map((message) => ({
        key: message.id,
        at: new Date(message.at),
        timed: true,
        whenText: message.at,
        kind: message.kind === "note" ? ("note" as const) : ("message" as const),
        author: byId.get(message.from),
        text: message.text,
        files: message.files,
      })),
      ...file.activity.map((item, index) => ({
        key: `log-${index}-${item.when}`,
        at: parseWhen(item.when, item.at),
        timed: Boolean(item.at),
        whenText: item.when === "Just now" ? "" : item.when,
        kind: "log" as const,
        text: item.text,
        files: [],
      })),
    ];
    const needle = query.trim().toLowerCase();
    return list
      .filter((entry) => !needle || `${entry.text} ${entry.author?.name ?? ""} ${entry.files.map((f) => f.name).join(" ")}`.toLowerCase().includes(needle))
      .sort((a, b) => (b.at?.getTime() ?? 0) - (a.at?.getTime() ?? 0));
  }, [thread, file.activity, byId, query]);

  const groups = useMemo(() => {
    const out: { label: string; items: Entry[] }[] = [];
    for (const entry of entries) {
      const label = dayLabel(entry.at, locale);
      if (out.at(-1)?.label === label) out.at(-1)!.items.push(entry);
      else out.push({ label, items: [entry] });
    }
    return out;
  }, [entries, locale]);

  const open = (next: Mode) => {
    setMode((current) => (current === next ? null : next));
    setEmoji(false);
    if (next !== "activity") window.setTimeout(() => boxRef.current?.focus(), 0);
  };

  const queue = (files: FileList) => {
    const ok = Array.from(files).filter((item) => {
      if (item.size <= MAX_FILE) return true;
      notify(tx(locale, `${item.name} is larger than 15 MB and was skipped.`, `${item.name} أكبر من 15 ميغابايت ولم يُرفق.`));
      return false;
    });
    setPending((list) => [...list, ...ok]);
    if (!mode || mode === "activity") setMode("message");
  };

  const send = async () => {
    if (!text.trim() && !pending.length) return;
    const files: ChatFile[] = [];
    for (const item of pending) {
      const id = chatId();
      await putBlob(id, item);
      files.push({ id, name: item.name, size: item.size, type: item.type });
    }
    postToCase(file.id, text.trim(), files, mode === "note");
    setText("");
    setPending([]);
    setEmoji(false);
  };

  const onKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      void send();
    }
  };

  const outsiders = users.filter((user) => user.active && !followers.includes(user.id));
  const meUser = byId.get(me);

  return (
    <aside className="ct" aria-label={tx(locale, "Case conversation", "محادثة القضية")}>
      <div className="ct-bar">
        <div className="ct-tabs">
          <button type="button" data-on={mode === "message"} onClick={() => open("message")}>
            <Mail size={15} /> {tx(locale, "Send message", "إرسال رسالة")}
          </button>
          <button type="button" data-on={mode === "note"} onClick={() => open("note")}>
            <StickyNote size={15} /> {tx(locale, "Log note", "تسجيل ملاحظة")}
          </button>
          <button type="button" data-on={mode === "activity"} onClick={() => open("activity")}>
            <ListTodo size={15} /> {tx(locale, "Activities", "الأنشطة")}
          </button>
        </div>
        <div className="ct-tools">
          <button type="button" data-on={searching} title={tx(locale, "Search messages", "البحث في الرسائل")} onClick={() => setSearching((v) => !v)}>
            <Search size={17} />
          </button>
          <button type="button" data-on={panel === "files"} title={tx(locale, "Attachments", "المرفقات")} onClick={() => setPanel((p) => (p === "files" ? null : "files"))}>
            <Paperclip size={17} />
            {threadFiles.length ? <sup>{threadFiles.length}</sup> : null}
          </button>
          <button type="button" data-on={panel === "followers"} title={tx(locale, "Followers", "المتابعون")} onClick={() => setPanel((p) => (p === "followers" ? null : "followers"))}>
            <UserRound size={17} />
            <sup>{followers.length}</sup>
          </button>
          <button type="button" className="ct-follow" data-on={following} onClick={() => followCase(file.id, [me], !following)}>
            {following ? (
              <>
                <span>{tx(locale, "Following", "متابَع")}</span>
                <span>{tx(locale, "Unfollow", "إلغاء المتابعة")}</span>
              </>
            ) : (
              tx(locale, "Follow", "متابعة")
            )}
          </button>
        </div>
      </div>

      {panel === "followers" ? (
        <div className="ct-panel">
          <ul>
            {followers.map((id) => (
              <li key={id}>
                <Avatar user={byId.get(id)} size={24} />
                <span>{byId.get(id)?.name ?? id}</span>
                <button type="button" title={tx(locale, "Remove", "إزالة")} onClick={() => followCase(file.id, [id], false)}>
                  <X size={13} />
                </button>
              </li>
            ))}
            {!followers.length ? <li className="ct-muted">{tx(locale, "No followers yet.", "لا متابعين بعد.")}</li> : null}
          </ul>
          {outsiders.length ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (!adding) return;
                followCase(file.id, [adding], true);
                setAdding("");
              }}
            >
              <select value={adding} onChange={(event) => setAdding(event.target.value)} aria-label={tx(locale, "Add followers", "إضافة متابعين")}>
                <option value="">{tx(locale, "Add followers…", "إضافة متابعين…")}</option>
                {outsiders.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name}
                  </option>
                ))}
              </select>
              <button type="submit" className="dk-btn" disabled={!adding}>
                <UserPlus size={14} /> {tx(locale, "Add", "إضافة")}
              </button>
            </form>
          ) : null}
        </div>
      ) : null}

      {panel === "files" ? (
        <div className="ct-panel ct-files">
          {threadFiles.length ? (
            threadFiles.map((item) => <Attachment key={item.id} file={item} mine={false} missingText={tx(locale, "Stored in another browser", "محفوظ في متصفح آخر")} />)
          ) : (
            <p className="ct-muted">{tx(locale, "No attachments in this conversation yet.", "لا مرفقات في هذه المحادثة بعد.")}</p>
          )}
        </div>
      ) : null}

      {searching ? (
        <label className="ct-search">
          <Search size={14} />
          <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder={tx(locale, "Search messages, notes and log…", "ابحث في الرسائل والملاحظات والسجل…")} />
        </label>
      ) : null}

      {mode === "message" || mode === "note" ? (
        <div className="ct-compose" data-note={mode === "note"}>
          {mode === "message" ? (
            <p className="ct-to">
              {tx(locale, "To:", "إلى:")} {recipients.length ? <b>{recipients.join(", ")}</b> : <em>{tx(locale, "No recipient", "لا مستلم")}</em>}
            </p>
          ) : null}
          <div className="ct-box">
            <Avatar user={meUser} size={36} />
            <div className="ct-field">
              <textarea
                ref={boxRef}
                rows={2}
                value={text}
                onChange={(event) => setText(event.target.value)}
                onKeyDown={onKey}
                placeholder={mode === "note" ? tx(locale, "Log an internal note…", "سجّل ملاحظة داخلية…") : tx(locale, "Send a message to followers…", "أرسل رسالة إلى المتابعين…")}
              />
              <button type="button" className="ct-emoji" aria-label="Emoji" onClick={() => setEmoji((v) => !v)}>
                <Smile size={20} />
              </button>
              {emoji ? (
                <div className="ct-emojis">
                  {EMOJI.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => {
                        setText((value) => `${value}${item}`);
                        boxRef.current?.focus();
                      }}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
          {pending.length ? (
            <ul className="ch-pending ct-pending">
              {pending.map((item, index) => (
                <li key={`${item.name}-${index}`}>
                  <Paperclip size={12} /> {item.name} <small>{formatBytes(item.size)}</small>
                  <button type="button" aria-label={tx(locale, "Remove", "إزالة")} onClick={() => setPending((list) => list.filter((_, i) => i !== index))}>
                    <X size={12} />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="ct-send">
            <button type="button" className="dk-btn solid" disabled={!text.trim() && !pending.length} onClick={() => void send()}>
              {mode === "note" ? tx(locale, "Log", "تسجيل") : tx(locale, "Send", "إرسال")}
            </button>
            <button type="button" className="ct-icon" title={tx(locale, "Attach files", "إرفاق ملفات")} onClick={() => fileRef.current?.click()}>
              <Paperclip size={19} />
            </button>
          </div>
        </div>
      ) : null}
      <input
        ref={fileRef}
        type="file"
        multiple
        hidden
        onChange={(event) => {
          if (event.target.files) queue(event.target.files);
          event.target.value = "";
        }}
      />

      {mode === "activity" ? <ScheduleForm file={file} locale={locale} onClose={() => setMode(null)} /> : null}

      {planned.length ? (
        <section className="ct-planned">
          <button type="button" className="ct-divider ct-toggle" aria-expanded={planOpen} onClick={() => setPlanOpen((v) => !v)}>
            <span>
              <ChevronDown size={15} /> {tx(locale, "Planned Activities", "الأنشطة المخطط لها")} {planOpen ? null : <em>{planned.length}</em>}
            </span>
          </button>
          {planOpen ? (
            <ul>
              {planned.map((item) => (
                <PlannedItem key={item.id} item={item} locale={locale} users={byId} joinable={file.milestone.startsWith("hearing") ? (file.milestone as HearingCode) : null} />
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      <div className="ct-feed">
        {groups.map((group) => (
          <section key={group.label}>
            <p className="ct-divider">
              <span>{group.label}</span>
            </p>
            <ul>
              {group.items.map((entry) => (
                <li key={entry.key} className="ct-entry" data-kind={entry.kind}>
                  {entry.kind === "log" ? (
                    <i className="ch-avatar ct-sys" style={{ width: 36, height: 36 }}>
                      {tx(locale, "S", "ص")}
                    </i>
                  ) : (
                    <Avatar user={entry.author} size={36} />
                  )}
                  <div>
                    <p className="ct-head">
                      <b>{entry.kind === "log" ? tx(locale, "Registry", "السجل") : (entry.author?.name ?? "—")}</b>
                      <time>{entry.timed ? clock(entry.at, entry.whenText, locale) : entry.whenText}</time>
                      {entry.kind === "note" ? <span className="ct-tag">{tx(locale, "Note", "ملاحظة")}</span> : null}
                    </p>
                    {entry.text ? <p className="ct-text">{entry.text}</p> : null}
                    {entry.files.length ? (
                      <div className="ct-attach">
                        {entry.files.map((item) => (
                          <Attachment key={item.id} file={item} mine={false} missingText={tx(locale, "Stored in another browser", "محفوظ في متصفح آخر")} />
                        ))}
                      </div>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {!groups.length ? <p className="ct-muted">{tx(locale, "Nothing matches.", "لا نتائج.")}</p> : null}
      </div>
    </aside>
  );
}
