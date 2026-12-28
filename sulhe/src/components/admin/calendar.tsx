"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Gavel, ListTodo } from "lucide-react";
import { useLocale, useT } from "@/components/admin/i18n";
import { localDay } from "@/data/chat";

export type CalEvent = {
  id: string;
  day: string;
  time?: string;
  title: string;
  detail?: string;
  kind: "hearing" | "task";
  href?: string;
  onOpen?: () => void;
};

function shiftMonth(anchor: Date, delta: number) {
  return new Date(anchor.getFullYear(), anchor.getMonth() + delta, 1);
}

function monthCells(anchor: Date, weekStart: number) {
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const start = new Date(first);
  start.setDate(1 - ((first.getDay() - weekStart + 7) % 7));
  const cells: Date[] = [];
  for (let index = 0; index < 42; index += 1) {
    const day = new Date(start);
    day.setDate(start.getDate() + index);
    cells.push(day);
  }
  while (cells.length > 28 && cells[cells.length - 7].getMonth() !== anchor.getMonth()) cells.splice(cells.length - 7, 7);
  return cells;
}

function sameDay(a: string, b: string) {
  return a === b;
}

export function MonthCalendar({
  events,
  weekStart = 0,
  onAdd,
}: {
  events: CalEvent[];
  weekStart?: number;
  onAdd?: (day: string) => void;
}) {
  const locale = useLocale();
  const t = useT();
  const [cursor, setCursor] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [picked, setPicked] = useState(() => localDay());
  const tag = locale === "ar" ? "ar-AE" : "en-GB";
  const cells = useMemo(() => monthCells(cursor, weekStart), [cursor, weekStart]);
  const byDay = useMemo(() => {
    const map = new Map<string, CalEvent[]>();
    for (const event of events) {
      const list = map.get(event.day) ?? [];
      list.push(event);
      map.set(event.day, list);
    }
    for (const list of map.values()) list.sort((a, b) => (a.time ?? "99").localeCompare(b.time ?? "99") || a.title.localeCompare(b.title));
    return map;
  }, [events]);

  const monthKey = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`;
  const inMonth = events.filter((event) => event.day.startsWith(monthKey));
  const hearings = inMonth.filter((event) => event.kind === "hearing").length;
  const tasks = inMonth.filter((event) => event.kind === "task").length;
  const today = localDay();
  const selected = cells.some((day) => sameDay(localDay(0, day), picked)) ? picked : localDay(0, cells.find((day) => day.getMonth() === cursor.getMonth()) ?? cells[0]);
  const agenda = byDay.get(selected) ?? [];
  const headings = cells.slice(0, 7);
  const title = new Intl.DateTimeFormat(tag, { month: "long", year: "numeric" }).format(cursor);
  const selectedLabel = new Intl.DateTimeFormat(tag, { weekday: "long", day: "numeric", month: "short" }).format(new Date(`${selected}T12:00:00`));

  return (
    <div className="cal">
      <div className="cal-bar">
        <div className="cal-nav">
          <button type="button" className="dk-btn" onClick={() => setCursor((month) => shiftMonth(month, -1))} aria-label={t("Previous month", "الشهر السابق")}>
            <ChevronLeft size={14} />
          </button>
          <b>{title}</b>
          <button type="button" className="dk-btn" onClick={() => setCursor((month) => shiftMonth(month, 1))} aria-label={t("Next month", "الشهر التالي")}>
            <ChevronRight size={14} />
          </button>
          <button
            type="button"
            className="dk-btn"
            onClick={() => {
              const now = new Date();
              setCursor(new Date(now.getFullYear(), now.getMonth(), 1));
              setPicked(localDay());
            }}
          >
            {t("Today", "اليوم")}
          </button>
        </div>
        <span className="cal-count">
          {hearings} {t("hearings", "جلسات")} · {tasks} {t("tasks", "مهام")}
        </span>
      </div>
      <div className="cal-layout">
        <div className="cal-board" role="grid" aria-label={title}>
          {headings.map((day) => (
            <span key={day.toISOString()} className="cal-dow">
              {day.toLocaleDateString(tag, { weekday: "short" })}
            </span>
          ))}
          {cells.map((day) => {
            const key = localDay(0, day);
            const items = byDay.get(key) ?? [];
            const outside = day.getMonth() !== cursor.getMonth();
            return (
              <div key={key} className="cal-day" data-out={outside} data-today={key === today} data-on={key === selected} onClick={() => setPicked(key)}>
                <span className="cal-num">{day.getDate()}</span>
                {items.slice(0, 3).map((event) => {
                  const label = (
                    <>
                      {event.time ? <small>{event.time}</small> : null}
                      {event.title}
                    </>
                  );
                  if (event.href) {
                    return (
                      <Link
                        key={event.id}
                        href={event.href}
                        className="cal-chip"
                        data-kind={event.kind}
                        title={event.detail ? `${event.detail} · ${event.title}` : event.title}
                        onClick={(click) => click.stopPropagation()}
                      >
                        {label}
                      </Link>
                    );
                  }
                  return (
                    <span key={event.id} className="cal-chip" data-kind={event.kind}>
                      {label}
                    </span>
                  );
                })}
                {items.length > 3 ? <span className="cal-more">+{items.length - 3}</span> : null}
              </div>
            );
          })}
        </div>
        <aside className="cal-agenda">
          <header>
            <div>
              <b>{selectedLabel}</b>
              <small>
                {agenda.length} {t("scheduled", "مجدول")}
              </small>
            </div>
            {onAdd ? (
              <button type="button" className="dk-btn" onClick={() => onAdd(selected)}>
                <ListTodo size={14} /> {t("Add task", "إضافة مهمة")}
              </button>
            ) : null}
          </header>
          {agenda.length ? (
            <ul>
              {agenda.map((event) => {
                const body = (
                  <>
                    <i data-kind={event.kind}>{event.kind === "hearing" ? <Gavel size={12} /> : <ListTodo size={12} />}</i>
                    <span>
                      <b>
                        {event.time ? <em>{event.time}</em> : null}
                        {event.title}
                      </b>
                      {event.detail ? <small>{event.detail}</small> : null}
                    </span>
                  </>
                );
                return (
                  <li key={event.id}>
                    {event.href ? (
                      <Link href={event.href}>{body}</Link>
                    ) : event.onOpen ? (
                      <button type="button" onClick={event.onOpen}>
                        {body}
                      </button>
                    ) : (
                      <div>{body}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p>{t("Nothing scheduled on this day.", "لا شيء مجدول في هذا اليوم.")}</p>
          )}
        </aside>
      </div>
    </div>
  );
}
