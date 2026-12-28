"use client";

import { useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { Briefcase, Download, FileText, MessagesSquare, Paperclip, Plus, Search, Send, UserMinus, UserPlus, Users, X } from "lucide-react";
import { Shell } from "@/components/admin/Shell";
import { useRegistry } from "@/components/admin/store";
import { chatId, shared, unread, type ChatFile } from "@/data/chat";
import type { User } from "@/data/masters";
import { formatBytes, getBlob, MAX_FILE, putBlob } from "@/lib/blobs";
import { localePath, type Locale } from "@/lib/paths";
import { DEMO_PEOPLE } from "@/lib/demo-live";

const copy = {
  en: {
    title: "Chat",
    search: "Search conversations",
    start: "New conversation",
    empty: "No conversations yet. Start one and add the people who should follow it.",
    pick: "Pick a conversation, or start a new one.",
    name: "Conversation name",
    namePh: "e.g. BN/2026/0001 · settlement terms",
    caseLabel: "Linked case (optional)",
    noCase: "No case",
    people: "Followers",
    findPeople: "Search people",
    create: "Create",
    cancel: "Cancel",
    write: "Write a message… (Enter to send, Shift+Enter for a new line)",
    attach: "Attach files",
    send: "Send",
    followers: "Followers",
    add: "Add follower",
    addBtn: "Add",
    remove: "Remove from conversation",
    you: "You",
    tooBig: "is larger than 15 MB and was skipped.",
    drop: "Drop files to attach",
    noMessages: "No messages yet. Say hello.",
    openCase: "Open case",
    missingFile: "This file is stored in another browser and cannot be opened here.",
    added: "added",
  },
  ar: {
    title: "المحادثات",
    search: "ابحث في المحادثات",
    start: "محادثة جديدة",
    empty: "لا توجد محادثات بعد. ابدأ واحدة وأضف من ينبغي أن يتابعها.",
    pick: "اختر محادثة، أو ابدأ محادثة جديدة.",
    name: "اسم المحادثة",
    namePh: "مثال: BN/2026/0001 · شروط التسوية",
    caseLabel: "القضية المرتبطة (اختياري)",
    noCase: "بلا قضية",
    people: "المتابعون",
    findPeople: "ابحث عن الأشخاص",
    create: "إنشاء",
    cancel: "إلغاء",
    write: "اكتب رسالة… (Enter للإرسال، Shift+Enter لسطر جديد)",
    attach: "إرفاق ملفات",
    send: "إرسال",
    followers: "المتابعون",
    add: "إضافة متابع",
    addBtn: "إضافة",
    remove: "إزالة من المحادثة",
    you: "أنت",
    tooBig: "أكبر من 15 ميغابايت ولم يُرفق.",
    drop: "أفلت الملفات لإرفاقها",
    noMessages: "لا رسائل بعد. ابدأ بالتحية.",
    openCase: "فتح القضية",
    missingFile: "هذا الملف محفوظ في متصفح آخر ولا يمكن فتحه هنا.",
    added: "أُضيف",
  },
};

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

export function Avatar({ user, size = 30 }: { user?: Pick<User, "id" | "name">; size?: number }) {
  const name = user?.name ?? "?";
  const hue = [...(user?.id ?? name)].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 360;
  return (
    <i className="ch-avatar" style={{ width: size, height: size, background: `hsl(${hue} 45% 42%)` }} title={name}>
      {initials(name)}
    </i>
  );
}

export function when(iso: string, locale: Locale) {
  const date = new Date(iso);
  const today = new Date();
  const sameDay = date.toDateString() === today.toDateString();
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-AE" : "en-GB", sameDay ? { hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "short" }).format(date);
}

export function Attachment({ file, mine, missingText }: { file: ChatFile; mine: boolean; missingText: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const image = file.type.startsWith("image/");

  useEffect(() => {
    let alive = true;
    let made: string | null = null;
    getBlob(file.id)
      .then((blob) => {
        if (!alive) return;
        if (!blob) return setMissing(true);
        made = URL.createObjectURL(blob);
        setUrl(made);
      })
      .catch(() => alive && setMissing(true));
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [file.id]);

  return (
    <a className="ch-file" data-mine={mine} href={url ?? undefined} download={file.name} title={missing ? missingText : file.name} aria-disabled={!url}>
      {image && url ? (
        // eslint-disable-next-line @next/next/no-img-element -- local blob preview
        <img src={url} alt={file.name} />
      ) : (
        <FileText size={18} />
      )}
      <span>
        <b>{file.name}</b>
        <small>{missing ? missingText : formatBytes(file.size)}</small>
      </span>
      {url ? <Download size={14} /> : null}
    </a>
  );
}

function NewChat({ locale, onDone }: { locale: Locale; onDone: (id: string | null) => void }) {
  const t = copy[locale];
  const { users, cases, me, createChat } = useRegistry();
  const [title, setTitle] = useState("");
  const [caseId, setCaseId] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const people = users.filter((user) => user.active && user.id !== me && `${user.name} ${user.email}`.toLowerCase().includes(query.toLowerCase()));
  const linked = cases.find((file) => file.id === caseId);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const name = title.trim() || (linked ? linked.caseNumber : picked.map((id) => users.find((user) => user.id === id)?.name).join(", "));
    if (!name) return;
    onDone(createChat({ title: name, caseId, members: picked }));
  };

  return (
    <div className="ch-modal" role="dialog" aria-modal="true" aria-label={t.start} onMouseDown={(event) => event.target === event.currentTarget && onDone(null)}>
      <form className="ch-dialog" onSubmit={submit}>
        <header>
          <h2>{t.start}</h2>
          <button type="button" className="ch-icon" onClick={() => onDone(null)} aria-label={t.cancel}>
            <X size={16} />
          </button>
        </header>
        <label>
          <span>{t.name}</span>
          <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder={t.namePh} autoFocus />
        </label>
        <label>
          <span>{t.caseLabel}</span>
          <select value={caseId} onChange={(event) => setCaseId(event.target.value)}>
            <option value="">{t.noCase}</option>
            {cases.map((file) => (
              <option key={file.id} value={file.id}>
                {file.caseNumber} · {file.customer}
              </option>
            ))}
          </select>
        </label>
        <div className="ch-pick">
          <span>
            {t.people} {picked.length ? `· ${picked.length}` : ""}
          </span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.findPeople} />
          <ul>
            {people.map((user) => (
              <li key={user.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={picked.includes(user.id)}
                    onChange={(event) => setPicked((list) => (event.target.checked ? [...list, user.id] : list.filter((id) => id !== user.id)))}
                  />
                  <Avatar user={user} size={26} />
                  <span>
                    <b>{user.name}</b>
                    <small>{user.email}</small>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </div>
        <footer>
          <button type="button" className="dk-btn" onClick={() => onDone(null)}>
            {t.cancel}
          </button>
          <button type="submit" className="dk-btn solid" disabled={!picked.length}>
            {t.create}
          </button>
        </footer>
      </form>
    </div>
  );
}

export function ChatScreen({ locale }: { locale: Locale }) {
  const t = copy[locale];
  const registry = useRegistry();
  const { chats, users, cases, me, sendChat, markChatRead, addChatMembers, removeChatMember, notify } = registry;
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [text, setText] = useState("");
  const [pending, setPending] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [showPeople, setShowPeople] = useState(true);
  const [adding, setAdding] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const byId = useMemo(() => new Map([...DEMO_PEOPLE, ...users].map((user) => [user.id, user])), [users]);
  const sorted = useMemo(
    () =>
      [...chats]
        .sort((a, b) => (shared(b).at(-1)?.at ?? b.createdAt).localeCompare(shared(a).at(-1)?.at ?? a.createdAt))
        .filter((thread) => `${thread.title} ${shared(thread).at(-1)?.text ?? ""}`.toLowerCase().includes(query.toLowerCase())),
    [chats, query],
  );
  const active = chats.find((thread) => thread.id === openId) ?? sorted[0];
  const linked = active ? cases.find((file) => file.id === active.caseId) : undefined;
  const messages = active ? shared(active) : [];
  const lastAt = messages.at(-1)?.at;

  useEffect(() => {
    if (active && unread(active, me)) markChatRead(active.id);
  }, [active, lastAt, me, markChatRead]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [active?.id, lastAt]);

  const queue = (files: FileList | File[]) => {
    const ok: File[] = [];
    for (const file of Array.from(files)) {
      if (file.size > MAX_FILE) notify(`${file.name} ${t.tooBig}`);
      else ok.push(file);
    }
    setPending((list) => [...list, ...ok]);
  };

  const send = async () => {
    if (!active || (!text.trim() && !pending.length)) return;
    const files: ChatFile[] = [];
    for (const file of pending) {
      const id = chatId();
      await putBlob(id, file);
      files.push({ id, name: file.name, size: file.size, type: file.type });
    }
    sendChat(active.id, text.trim(), files);
    setText("");
    setPending([]);
  };

  const onKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void send();
    }
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    if (event.dataTransfer.files.length) queue(event.dataTransfer.files);
  };

  const outsiders = active ? users.filter((user) => user.active && !active.members.includes(user.id)) : [];

  return (
    <Shell locale={locale}>
      <div className="dk-page ch-page">
        <aside className="ch-list">
          <header>
            <h1>{t.title}</h1>
            <button type="button" className="dk-btn solid" onClick={() => setCreating(true)}>
              <Plus size={14} /> {t.start}
            </button>
          </header>
          <label className="ch-search">
            <Search size={15} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.search} />
          </label>
          <ul>
            {sorted.map((thread) => {
              const last = shared(thread).at(-1);
              const count = unread(thread, me);
              return (
                <li key={thread.id}>
                  <button type="button" data-on={thread.id === active?.id} onClick={() => setOpenId(thread.id)}>
                    <span className="ch-stack">
                      {thread.members
                        .filter((id) => id !== me)
                        .slice(0, 2)
                        .map((id) => (
                          <Avatar key={id} user={byId.get(id)} size={26} />
                        ))}
                    </span>
                    <span className="ch-meta">
                      <b>{thread.title}</b>
                      <small>
                        {last ? `${last.from === me ? `${t.you}: ` : `${byId.get(last.from)?.name.split(" ")[0] ?? ""}: `}${last.text || `📎 ${last.files[0]?.name ?? ""}`}` : t.noMessages}
                      </small>
                    </span>
                    <span className="ch-side">
                      <time>{when(last?.at ?? thread.createdAt, locale)}</time>
                      {count ? <em>{count}</em> : null}
                    </span>
                  </button>
                </li>
              );
            })}
            {!sorted.length ? <li className="ch-empty">{t.empty}</li> : null}
          </ul>
        </aside>

        {active ? (
          <section
            className="ch-thread"
            data-dragging={dragging}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={(event) => event.currentTarget === event.target && setDragging(false)}
            onDrop={onDrop}
          >
            <header>
              <div>
                <h2>{active.title}</h2>
                <p>
                  {linked ? (
                    <Link href={localePath(locale, `/workspace/matters/${linked.id}`)}>
                      <Briefcase size={13} /> {linked.caseNumber}
                    </Link>
                  ) : null}
                  <span>
                    <Users size={13} /> {active.members.length}
                  </span>
                </p>
              </div>
              <button type="button" className="dk-btn" data-on={showPeople} onClick={() => setShowPeople((v) => !v)}>
                <Users size={14} /> {t.followers}
              </button>
            </header>

            <div className="ch-messages" ref={listRef}>
              {messages.length ? null : <p className="ch-empty">{t.noMessages}</p>}
              {messages.map((message, index) => {
                const mine = message.from === me;
                const author = byId.get(message.from);
                const grouped = messages[index - 1]?.from === message.from;
                return (
                  <div key={message.id} className="ch-msg" data-mine={mine} data-grouped={grouped}>
                    {!mine && !grouped ? <Avatar user={author} /> : <i className="ch-gap" />}
                    <div>
                      {!grouped ? (
                        <p className="ch-who">
                          <b>{mine ? t.you : (author?.name ?? message.from)}</b> <time>{when(message.at, locale)}</time>
                        </p>
                      ) : null}
                      {message.text ? <p className="ch-bubble">{message.text}</p> : null}
                      {message.files.map((file) => (
                        <Attachment key={file.id} file={file} mine={mine} missingText={t.missingFile} />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <form
              className="ch-compose"
              onSubmit={(event) => {
                event.preventDefault();
                void send();
              }}
            >
              {pending.length ? (
                <ul className="ch-pending">
                  {pending.map((file, index) => (
                    <li key={`${file.name}-${index}`}>
                      <Paperclip size={12} /> {file.name} <small>{formatBytes(file.size)}</small>
                      <button type="button" aria-label={t.cancel} onClick={() => setPending((list) => list.filter((_, i) => i !== index))}>
                        <X size={12} />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
              <div className="ch-row">
                <button type="button" className="ch-icon" title={t.attach} aria-label={t.attach} onClick={() => fileRef.current?.click()}>
                  <Paperclip size={18} />
                </button>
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
                <textarea rows={1} value={text} onChange={(event) => setText(event.target.value)} onKeyDown={onKey} placeholder={t.write} />
                <button type="submit" className="ch-send" disabled={!text.trim() && !pending.length} aria-label={t.send}>
                  <Send size={16} />
                </button>
              </div>
            </form>
            {dragging ? <div className="ch-drop">{t.drop}</div> : null}
          </section>
        ) : (
          <section className="ch-thread ch-none">
            <MessagesSquare size={36} />
            <p>{t.pick}</p>
          </section>
        )}

        {active && showPeople ? (
          <aside className="ch-people">
            <h3>
              {t.followers} · {active.members.length}
            </h3>
            <ul>
              {active.members.map((id) => {
                const user = byId.get(id);
                return (
                  <li key={id}>
                    <Avatar user={user} size={28} />
                    <span>
                      <b>{id === me ? `${user?.name ?? id} (${t.you})` : (user?.name ?? id)}</b>
                      <small>{user?.email}</small>
                    </span>
                    {id !== me ? (
                      <button type="button" className="ch-icon" title={t.remove} aria-label={t.remove} onClick={() => removeChatMember(active.id, id)}>
                        <UserMinus size={14} />
                      </button>
                    ) : null}
                  </li>
                );
              })}
            </ul>
            {outsiders.length ? (
              <form
                className="ch-add"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!adding) return;
                  addChatMembers(active.id, [adding]);
                  notify(`${byId.get(adding)?.name} ${t.added}.`);
                  setAdding("");
                }}
              >
                <span>{t.add}</span>
                <select value={adding} onChange={(event) => setAdding(event.target.value)}>
                  <option value="">—</option>
                  {outsiders.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name}
                    </option>
                  ))}
                </select>
                <button type="submit" className="dk-btn" disabled={!adding}>
                  <UserPlus size={14} /> {t.addBtn}
                </button>
              </form>
            ) : null}
            {linked ? (
              <Link className="dk-btn" href={localePath(locale, `/workspace/matters/${linked.id}`)}>
                <Briefcase size={14} /> {t.openCase}
              </Link>
            ) : null}
          </aside>
        ) : null}
      </div>
      {creating ? (
        <NewChat
          locale={locale}
          onDone={(id) => {
            setCreating(false);
            if (id) setOpenId(id);
          }}
        />
      ) : null}
    </Shell>
  );
}
