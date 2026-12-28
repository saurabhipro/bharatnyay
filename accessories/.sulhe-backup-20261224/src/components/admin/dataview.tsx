"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type DragEvent as ReactDragEvent, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CalendarDays,
  ChartColumn,
  ChartLine,
  ChartPie,
  ChevronDown,
  ChevronRight,
  Download,
  Filter,
  GripVertical,
  Layers,
  List,
  Search,
  SlidersHorizontal,
  SquareKanban,
  X,
  type LucideIcon,
} from "lucide-react";
import type { Locale } from "@/lib/paths";
import { money as formatMoney } from "@/lib/currency";

export type Column<T> = {
  key: string;
  label: string;
  value: (row: T) => string | number;
  render?: (row: T) => ReactNode;
  sum?: boolean;
  money?: boolean;
  optional?: boolean;
  align?: "end";
};

export type FilterDef<T> = { key: string; label: string; group: string; test: (row: T) => boolean };
export type GroupDef<T> = { key: string; label: string; value: (row: T) => string; order?: string[]; color?: (value: string) => string };
export type Measure<T> = { key: string; label: string; value: (row: T) => number; money?: boolean };

type View = "list" | "kanban" | "graph" | "calendar";
type Chart = "bar" | "line" | "pie";

const PALETTE = ["#1e40af", "#0f766e", "#7c3aed", "#b45309", "#be123c", "#0369a1", "#4d7c0f", "#475569"];
const CHUNK = 12;

function tx(locale: Locale, en: string, ar: string) {
  return locale === "ar" ? ar : en;
}

function format(value: number, money?: boolean) {
  return money ? formatMoney(value) : value.toLocaleString("en");
}

function csv(rows: (string | number)[][]) {
  return rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
}

function save(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function DataView<T>({
  locale,
  title,
  subtitle,
  icon: Icon,
  rows,
  rowKey,
  columns,
  filters = [],
  groups = [],
  measures = [],
  search,
  defaultFilters = [],
  defaultGroup,
  views = ["list", "kanban", "graph"],
  calendar,
  kanban,
  bulk,
  onOpen,
  activeKey,
  exportName,
  actions,
}: {
  locale: Locale;
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  rows: T[];
  rowKey: (row: T) => string;
  columns: Column<T>[];
  filters?: FilterDef<T>[];
  groups?: GroupDef<T>[];
  measures?: Measure<T>[];
  search: (row: T) => string;
  defaultFilters?: string[];
  defaultGroup?: string;
  views?: View[];
  calendar?: (rows: T[]) => ReactNode;
  kanban?: { group: string; card: (row: T) => ReactNode; onMove?: (row: T, value: string) => void };
  bulk?: (rows: T[], clear: () => void) => ReactNode;
  onOpen?: (row: T) => void;
  activeKey?: string;
  exportName: string;
  actions?: ReactNode;
}) {
  const [view, setView] = useState<View>(views[0]);
  const [draft, setDraft] = useState("");
  const [terms, setTerms] = useState<string[]>([]);
  const [active, setActive] = useState<string[]>(defaultFilters);
  const [groupKey, setGroupKey] = useState<string | null>(defaultGroup ?? null);
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const [shown, setShown] = useState(CHUNK);
  const sentinelRef = useRef<HTMLTableRowElement>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [hidden, setHidden] = useState<Set<string>>(() => new Set(columns.filter((column) => column.optional).map((column) => column.key)));
  const [order, setOrder] = useState<string[]>(() => columns.map((column) => column.key));
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [overKey, setOverKey] = useState<string | null>(null);
  const [folded, setFolded] = useState<Set<string>>(new Set());
  const [menu, setMenu] = useState<"search" | "columns" | null>(null);
  const [measureKey, setMeasureKey] = useState("count");
  const [chart, setChart] = useState<Chart>("bar");
  const [dragging, setDragging] = useState<string | null>(null);
  const columnKey = columns.map((column) => column.key).join("\0");

  useLayoutEffect(() => {
    const keys = columnKey ? columnKey.split("\0") : [];
    let saved: string[] = [];
    try {
      const parsed = JSON.parse(localStorage.getItem(`sulh-cols:${exportName}`) ?? "null");
      if (Array.isArray(parsed)) saved = parsed.filter((key) => typeof key === "string");
    } catch {
      saved = [];
    }
    const known = new Set(keys);
    const next = saved.filter((key) => known.has(key));
    for (const key of keys) if (!next.includes(key)) next.push(key);
    setOrder(next);
  }, [exportName, columnKey]);

  const shownColumns = order.flatMap((key) => {
    const column = columns.find((item) => item.key === key);
    return column && !hidden.has(column.key) ? [column] : [];
  });

  const placeColumn = (from: string, to: string) => {
    if (!from || from === to) return;
    setOrder((prev) => {
      const next = [...prev];
      const start = next.indexOf(from);
      const end = next.indexOf(to);
      if (start < 0 || end < 0) return prev;
      next.splice(start, 1);
      next.splice(end, 0, from);
      localStorage.setItem(`sulh-cols:${exportName}`, JSON.stringify(next));
      return next;
    });
  };
  const group = groups.find((item) => item.key === groupKey) ?? null;

  const filtered = useMemo(() => {
    const needles = terms.map((term) => term.toLowerCase());
    const chosen = filters.filter((item) => active.includes(item.key));
    const byGroup = new Map<string, FilterDef<T>[]>();
    for (const item of chosen) byGroup.set(item.group, [...(byGroup.get(item.group) ?? []), item]);
    let list = rows.filter((row) => {
      const text = search(row).toLowerCase();
      if (!needles.every((needle) => text.includes(needle))) return false;
      return [...byGroup.values()].every((set) => set.some((item) => item.test(row)));
    });
    if (sort) {
      const column = columns.find((item) => item.key === sort.key);
      if (column) {
        list = [...list].sort((a, b) => {
          const left = column.value(a);
          const right = column.value(b);
          const order = typeof left === "number" && typeof right === "number" ? left - right : String(left).localeCompare(String(right), "en", { numeric: true });
          return order * sort.dir;
        });
      }
    }
    return list;
  }, [rows, terms, active, filters, sort, columns, search]);

  const bucket = (def: GroupDef<T>, list: T[]) => {
    const map = new Map<string, T[]>();
    for (const value of def.order ?? []) map.set(value, []);
    for (const row of list) {
      const value = def.value(row) || tx(locale, "None", "بدون");
      map.set(value, [...(map.get(value) ?? []), row]);
    }
    const entries = [...map.entries()];
    if (!def.order) entries.sort((a, b) => a[0].localeCompare(b[0], "en", { numeric: true }));
    return entries.map(([value, items], index) => ({ value, items, color: def.color?.(value) ?? PALETTE[index % PALETTE.length] }));
  };

  const grouped = group ? bucket(group, filtered).filter((entry) => entry.items.length) : null;
  const unitCount = grouped ? grouped.length : filtered.length;
  const visibleGroups = grouped ? grouped.slice(0, shown) : null;
  const pageRows = grouped ? visibleGroups!.flatMap((entry) => entry.items) : filtered.slice(0, shown);
  const more = shown < unitCount;
  const pickedRows = filtered.filter((row) => picked.has(rowKey(row)));
  const allOnPage = pageRows.length > 0 && pageRows.every((row) => picked.has(rowKey(row)));

  const clear = () => setPicked(new Set());
  const reset = () => setShown(CHUNK);

  useEffect(() => {
    const target = sentinelRef.current;
    if (!target || !more || view !== "list") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setShown((count) => count + CHUNK);
      },
      { rootMargin: "280px" },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [more, shown, view, unitCount]);
  const toggle = (key: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const exportRows = (list: T[]) => {
    save(exportName, csv([shownColumns.map((column) => column.label), ...list.map((row) => shownColumns.map((column) => column.value(row)))]));
  };

  const facets: { key: string; icon: LucideIcon; text: string; remove: () => void }[] = [];
  const activeGroups = [...new Set(filters.filter((item) => active.includes(item.key)).map((item) => item.group))];
  for (const name of activeGroups) {
    const labels = filters.filter((item) => item.group === name && active.includes(item.key)).map((item) => item.label);
    facets.push({
      key: `f-${name}`,
      icon: Filter,
      text: labels.join(tx(locale, " or ", " أو ")),
      remove: () => {
        setActive((prev) => prev.filter((key) => filters.find((item) => item.key === key)?.group !== name));
        reset();
      },
    });
  }
  if (group) facets.push({ key: "group", icon: Layers, text: group.label, remove: () => setGroupKey(null) });
  terms.forEach((term, index) =>
    facets.push({
      key: `s-${index}`,
      icon: Search,
      text: term,
      remove: () => {
        setTerms((prev) => prev.filter((_, at) => at !== index));
        reset();
      },
    }),
  );

  const filterGroups = [...new Set(filters.map((item) => item.group))];
  const viewIcons: Record<View, LucideIcon> = { list: List, calendar: CalendarDays, kanban: SquareKanban, graph: ChartColumn };
  const viewNames: Record<View, string> = {
    list: tx(locale, "List", "قائمة"),
    calendar: tx(locale, "Calendar", "التقويم"),
    kanban: tx(locale, "Kanban", "كانبان"),
    graph: tx(locale, "Graph", "رسم"),
  };

  const sums = (list: T[]) =>
    shownColumns.map((column) => (column.sum ? format(list.reduce((total, row) => total + Number(column.value(row) || 0), 0), column.money) : null));

  const renderRow = (row: T) => {
    const key = rowKey(row);
    return (
      <tr
        key={key}
        data-picked={picked.has(key)}
        data-on={activeKey === key}
        className={onOpen ? "dv-click" : undefined}
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("button,a,input,label")) return;
          onOpen?.(row);
        }}
      >
        <td className="dv-check">
          <input type="checkbox" checked={picked.has(key)} onChange={() => toggle(key)} aria-label={tx(locale, "Select row", "اختيار الصف")} />
        </td>
        {shownColumns.map((column) => (
          <td key={column.key} className={column.align === "end" || column.money ? "num" : undefined}>
            {column.render ? column.render(row) : column.money ? formatMoney(Number(column.value(row))) : column.value(row)}
          </td>
        ))}
        <td />
      </tr>
    );
  };

  return (
    <div className="dv">
      <div className="dv-control">
        <div className="dv-title">
          {Icon ? (
            <span className="dv-icon">
              <Icon size={16} />
            </span>
          ) : null}
          <div>
            <h1>{title}</h1>
            {subtitle ? <p>{subtitle}</p> : null}
          </div>
          {actions ? <div className="dv-actions">{actions}</div> : null}
        </div>

        <div className="dv-searchrow">
          <div className="dv-search">
            <Search size={15} className="dv-search-icon" />
            {facets.map((facet) => (
              <span key={facet.key} className="dv-facet">
                <facet.icon size={12} />
                <span>{facet.text}</span>
                <button type="button" onClick={facet.remove} aria-label={tx(locale, "Remove", "إزالة")}>
                  <X size={12} />
                </button>
              </span>
            ))}
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && draft.trim()) {
                  setTerms((prev) => [...prev, draft.trim()]);
                  setDraft("");
                  reset();
                }
                if (event.key === "Backspace" && !draft && facets.length) facets[facets.length - 1].remove();
              }}
              placeholder={tx(locale, "Search… press Enter", "ابحث… ثم Enter")}
              aria-label={tx(locale, "Search records", "البحث في السجلات")}
            />
            <button type="button" className="dv-caret" data-on={menu === "search"} onClick={() => setMenu(menu === "search" ? null : "search")} aria-label={tx(locale, "Filters and grouping", "التصفية والتجميع")}>
              <ChevronDown size={15} />
            </button>
            {menu === "search" ? (
              <>
                <div className="dv-scrim" onClick={() => setMenu(null)} />
                <div className="dv-menu">
                  <section>
                    <h4>
                      <Filter size={13} /> {tx(locale, "Filters", "التصفية")}
                    </h4>
                    {filterGroups.map((name, index) => (
                      <div key={name}>
                        {index ? <hr /> : null}
                        {filters
                          .filter((item) => item.group === name)
                          .map((item) => {
                            const on = active.includes(item.key);
                            return (
                              <button
                                key={item.key}
                                type="button"
                                data-on={on}
                                onClick={() => {
                                  setActive((prev) => (on ? prev.filter((key) => key !== item.key) : [...prev, item.key]));
                                  reset();
                                }}
                              >
                                {item.label}
                                <span className="dv-count">{rows.filter(item.test).length}</span>
                              </button>
                            );
                          })}
                      </div>
                    ))}
                  </section>
                  <section>
                    <h4>
                      <Layers size={13} /> {tx(locale, "Group by", "تجميع حسب")}
                    </h4>
                    {groups.map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        data-on={groupKey === item.key}
                        onClick={() => {
                          setGroupKey(groupKey === item.key ? null : item.key);
                          setFolded(new Set());
                          reset();
                        }}
                      >
                        {item.label}
                      </button>
                    ))}
                  </section>
                </div>
              </>
            ) : null}
          </div>

          <div className="dv-right">
            {view === "list" && unitCount ? (
              <span className="dv-countline">
                <b>{Math.min(shown, unitCount)}</b>
                {more ? ` / ${unitCount}` : ""}{" "}
                {grouped
                  ? unitCount === 1
                    ? tx(locale, "group", "مجموعة")
                    : tx(locale, "groups", "مجموعات")
                  : unitCount === 1
                    ? tx(locale, "record", "سجل")
                    : tx(locale, "records", "سجلات")}
              </span>
            ) : null}
            <div className="dv-switch" role="tablist">
              {views.map((item) => {
                const ViewIcon = viewIcons[item];
                return (
                  <button key={item} type="button" data-on={view === item} onClick={() => setView(item)} title={viewNames[item]} aria-label={viewNames[item]}>
                    <ViewIcon size={15} />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {picked.size ? (
          <div className="dv-bulk">
            <b>
              {picked.size} {tx(locale, "selected", "محدد")}
            </b>
            {picked.size < filtered.length ? (
              <button type="button" className="dv-link" onClick={() => setPicked(new Set(filtered.map(rowKey)))}>
                {tx(locale, `Select all ${filtered.length}`, `تحديد الكل ${filtered.length}`)}
              </button>
            ) : null}
            <button type="button" className="dv-link" onClick={clear}>
              {tx(locale, "Clear", "إلغاء")}
            </button>
            <span className="dv-bulk-actions">
              <button type="button" className="dk-btn" onClick={() => exportRows(pickedRows)}>
                <Download size={14} /> {tx(locale, "Export", "تصدير")}
              </button>
              {bulk?.(pickedRows, clear)}
            </span>
          </div>
        ) : null}
      </div>

      {view === "list" ? (
        <div className="dv-sheet">
          <table className="dv-table">
            <thead>
              <tr>
                <th className="dv-check">
                  <input
                    type="checkbox"
                    checked={allOnPage}
                    onChange={() =>
                      setPicked((prev) => {
                        const next = new Set(prev);
                        for (const row of pageRows) {
                          if (allOnPage) next.delete(rowKey(row));
                          else next.add(rowKey(row));
                        }
                        return next;
                      })
                    }
                    aria-label={tx(locale, "Select shown records", "تحديد السجلات الظاهرة")}
                  />
                </th>
                {shownColumns.map((column) => {
                  const on = sort?.key === column.key;
                  const SortIcon = on ? (sort.dir === 1 ? ArrowUp : ArrowDown) : ArrowUpDown;
                  return (
                    <th
                      key={column.key}
                      className={column.align === "end" || column.money ? "num" : undefined}
                      data-drag={dragKey === column.key ? "true" : undefined}
                      data-over={overKey === column.key ? "true" : undefined}
                      onDragOver={(event) => {
                        event.preventDefault();
                        if (dragKey && dragKey !== column.key) setOverKey(column.key);
                      }}
                      onDrop={(event) => {
                        event.preventDefault();
                        placeColumn(event.dataTransfer.getData("text/plain") || dragKey || "", column.key);
                        setDragKey(null);
                        setOverKey(null);
                      }}
                    >
                      <button
                        type="button"
                        className="dv-sort"
                        data-on={on}
                        draggable
                        title={tx(locale, "Drag to move. Click to sort.", "اسحب للنقل. انقر للترتيب.")}
                        onDragStart={(event: ReactDragEvent<HTMLButtonElement>) => {
                          event.dataTransfer.setData("text/plain", column.key);
                          event.dataTransfer.effectAllowed = "move";
                          setDragKey(column.key);
                        }}
                        onDragEnd={() => {
                          setDragKey(null);
                          setOverKey(null);
                        }}
                        onClick={() => setSort(on ? (sort.dir === 1 ? { key: column.key, dir: -1 } : null) : { key: column.key, dir: 1 })}
                      >
                        <GripVertical size={12} className="dv-grip" />
                        {column.label}
                        <SortIcon size={12} />
                      </button>
                    </th>
                  );
                })}
                <th className="dv-cols">
                  <button type="button" onClick={() => setMenu(menu === "columns" ? null : "columns")} aria-label={tx(locale, "Optional columns", "أعمدة اختيارية")}>
                    <SlidersHorizontal size={14} />
                  </button>
                  {menu === "columns" ? (
                    <>
                      <div className="dv-scrim" onClick={() => setMenu(null)} />
                      <div className="dv-menu dv-menu-cols">
                        <h4>{tx(locale, "Columns", "الأعمدة")}</h4>
                        {order.flatMap((key) => {
                          const column = columns.find((item) => item.key === key);
                          return column ? [column] : [];
                        }).map((column) => (
                          <label key={column.key}>
                            <input
                              type="checkbox"
                              checked={!hidden.has(column.key)}
                              onChange={() =>
                                setHidden((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(column.key)) next.delete(column.key);
                                  else next.add(column.key);
                                  return next;
                                })
                              }
                            />
                            {column.label}
                          </label>
                        ))}
                      </div>
                    </>
                  ) : null}
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleGroups
                ? visibleGroups.map((entry) => {
                    const open = !folded.has(entry.value);
                    return [
                      <tr
                        key={`g-${entry.value}`}
                        className="dv-group"
                        onClick={() =>
                          setFolded((prev) => {
                            const next = new Set(prev);
                            if (next.has(entry.value)) next.delete(entry.value);
                            else next.add(entry.value);
                            return next;
                          })
                        }
                      >
                        <td className="dv-check">
                          <ChevronRight size={14} className={open ? "dv-turn" : undefined} />
                        </td>
                        {sums(entry.items).map((total, index) =>
                          index === 0 ? (
                            <td key="label">
                              <i style={{ background: entry.color }} />
                              {entry.value} <span className="dv-count">{entry.items.length}</span>
                            </td>
                          ) : (
                            <td key={shownColumns[index].key} className="num">
                              {total}
                            </td>
                          ),
                        )}
                        <td />
                      </tr>,
                      ...(open ? entry.items.map(renderRow) : []),
                    ];
                  })
                : pageRows.map(renderRow)}
              {!filtered.length ? (
                <tr>
                  <td colSpan={shownColumns.length + 2} className="dv-empty">
                    {tx(locale, "No record matches these filters.", "لا يوجد سجل مطابق.")}
                  </td>
                </tr>
              ) : more ? (
                <tr ref={sentinelRef} className="dv-more">
                  <td colSpan={shownColumns.length + 2}>{tx(locale, "Loading more…", "جارٍ تحميل المزيد…")}</td>
                </tr>
              ) : null}
            </tbody>
            {shownColumns.some((column) => column.sum) && filtered.length ? (
              <tfoot>
                <tr>
                  <td />
                  {sums(filtered).map((total, index) => (
                    <td key={shownColumns[index].key} className="num">
                      {index === 0 ? <span className="dv-foot-label">{tx(locale, "Total", "الإجمالي")}</span> : total}
                    </td>
                  ))}
                  <td />
                </tr>
              </tfoot>
            ) : null}
          </table>
        </div>
      ) : null}

      {view === "kanban" && kanban ? (
        <Kanban
          locale={locale}
          lanes={bucket(groups.find((item) => item.key === (groupKey ?? kanban.group)) ?? groups[0], filtered)}
          rowKey={rowKey}
          card={kanban.card}
          measure={measures[0]}
          picked={picked}
          toggle={toggle}
          onOpen={onOpen}
          activeKey={activeKey}
          dragging={dragging}
          setDragging={setDragging}
          onMove={groupKey && groupKey !== kanban.group ? undefined : kanban.onMove}
        />
      ) : null}

      {view === "calendar" && calendar ? <div className="dv-calendar">{calendar(filtered)}</div> : null}

      {view === "graph" ? (
        <Graph
          locale={locale}
          buckets={bucket(group ?? groups[0], filtered)}
          groupLabel={(group ?? groups[0])?.label ?? ""}
          measures={measures}
          measureKey={measureKey}
          setMeasureKey={setMeasureKey}
          chart={chart}
          setChart={setChart}
        />
      ) : null}
    </div>
  );
}

function Kanban<T>({
  locale,
  lanes,
  rowKey,
  card,
  measure,
  picked,
  toggle,
  onOpen,
  activeKey,
  dragging,
  setDragging,
  onMove,
}: {
  locale: Locale;
  lanes: { value: string; items: T[]; color: string }[];
  rowKey: (row: T) => string;
  card: (row: T) => ReactNode;
  measure?: Measure<T>;
  picked: Set<string>;
  toggle: (key: string) => void;
  onOpen?: (row: T) => void;
  activeKey?: string;
  dragging: string | null;
  setDragging: (key: string | null) => void;
  onMove?: (row: T, value: string) => void;
}) {
  const [over, setOver] = useState<string | null>(null);
  const all = lanes.flatMap((lane) => lane.items);
  const peak = Math.max(1, ...lanes.map((lane) => lane.items.length));
  return (
    <div className="dv-kanban">
      {lanes.map((lane) => (
        <section
          key={lane.value}
          className="dv-lane"
          data-over={over === lane.value}
          onDragOver={(event) => {
            if (!onMove) return;
            event.preventDefault();
            setOver(lane.value);
          }}
          onDragLeave={() => setOver(null)}
          onDrop={(event) => {
            event.preventDefault();
            setOver(null);
            const row = all.find((item) => rowKey(item) === dragging);
            setDragging(null);
            if (row && onMove) onMove(row, lane.value);
          }}
        >
          <header>
            <b>{lane.value}</b>
            <span className="dv-count">{lane.items.length}</span>
            {measure ? <em>{format(lane.items.reduce((total, row) => total + measure.value(row), 0), measure.money)}</em> : null}
            <i>
              <u style={{ width: `${(lane.items.length / peak) * 100}%`, background: lane.color }} />
            </i>
          </header>
          <div className="dv-cards">
            {lane.items.map((row) => {
              const key = rowKey(row);
              return (
                <article
                  key={key}
                  className="dv-card"
                  data-picked={picked.has(key)}
                  data-on={activeKey === key}
                  data-drag={dragging === key}
                  draggable={Boolean(onMove)}
                  onDragStart={() => setDragging(key)}
                  onDragEnd={() => setDragging(null)}
                  onClick={(event) => {
                    if ((event.target as HTMLElement).closest("button,a,input,label")) return;
                    onOpen?.(row);
                  }}
                  style={{ borderInlineStartColor: lane.color }}
                >
                  <input type="checkbox" checked={picked.has(key)} onChange={() => toggle(key)} aria-label={tx(locale, "Select card", "اختيار البطاقة")} />
                  {card(row)}
                </article>
              );
            })}
            {!lane.items.length ? <p className="dv-lane-empty">{tx(locale, "Nothing here", "لا شيء هنا")}</p> : null}
          </div>
        </section>
      ))}
    </div>
  );
}

function conic(data: { value: number; color: string }[], total: number) {
  let cursor = 0;
  return data
    .map((item) => {
      const start = (cursor / total) * 100;
      cursor += item.value;
      return `${item.color} ${start}% ${(cursor / total) * 100}%`;
    })
    .join(", ");
}

function Graph<T>({
  locale,
  buckets,
  groupLabel,
  measures,
  measureKey,
  setMeasureKey,
  chart,
  setChart,
}: {
  locale: Locale;
  buckets: { value: string; items: T[]; color: string }[];
  groupLabel: string;
  measures: Measure<T>[];
  measureKey: string;
  setMeasureKey: (key: string) => void;
  chart: Chart;
  setChart: (chart: Chart) => void;
}) {
  const measure = measures.find((item) => item.key === measureKey);
  const data = buckets.map((entry) => ({
    label: entry.value,
    color: entry.color,
    count: entry.items.length,
    value: measure ? entry.items.reduce((total, row) => total + measure.value(row), 0) : entry.items.length,
  }));
  const total = data.reduce((sum, item) => sum + item.value, 0) || 1;
  const peak = Math.max(1, ...data.map((item) => item.value));
  const width = 720;
  const height = 260;
  const pad = { left: 56, right: 16, top: 18, bottom: 46 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const step = plotW / Math.max(1, data.length);
  const yOf = (value: number) => pad.top + plotH - (value / peak) * plotH;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((share) => share * peak);
  const short = (value: number) => (value >= 1_000_000 ? `${(value / 1_000_000).toFixed(1)}M` : value >= 1000 ? `${Math.round(value / 1000)}k` : String(Math.round(value)));
  const charts: [Chart, LucideIcon, string][] = [
    ["bar", ChartColumn, tx(locale, "Bar", "أعمدة")],
    ["line", ChartLine, tx(locale, "Line", "خط")],
    ["pie", ChartPie, tx(locale, "Pie", "دائري")],
  ];

  return (
    <div className="dv-graph">
      <div className="dv-graph-bar">
        <label>
          {tx(locale, "Measure", "المقياس")}
          <select value={measureKey} onChange={(event) => setMeasureKey(event.target.value)}>
            <option value="count">{tx(locale, "Count", "العدد")}</option>
            {measures.map((item) => (
              <option key={item.key} value={item.key}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <div className="dv-switch">
          {charts.map(([key, ChartIcon, label]) => (
            <button key={key} type="button" data-on={chart === key} onClick={() => setChart(key)} title={label} aria-label={label}>
              <ChartIcon size={15} />
            </button>
          ))}
        </div>
        <span className="dv-graph-note">
          {tx(locale, "Grouped by", "مجمّع حسب")} <b>{groupLabel}</b>
        </span>
      </div>

      <div className="dv-graph-body">
        {chart === "pie" ? (
          <div className="dv-pie">
            <div
              className="dv-pie-disc"
              style={{
                background: data.length ? `conic-gradient(${conic(data, total)})` : "#eef0f3",
              }}
            >
              <span>
                <b>{format(data.reduce((sum, item) => sum + item.value, 0), measure?.money)}</b>
                <small>{measure?.label ?? tx(locale, "Count", "العدد")}</small>
              </span>
            </div>
          </div>
        ) : (
          <svg viewBox={`0 0 ${width} ${height}`} className="dv-svg" role="img" aria-label={groupLabel}>
            {ticks.map((tick) => (
              <g key={tick}>
                <line x1={pad.left} x2={width - pad.right} y1={yOf(tick)} y2={yOf(tick)} className="dv-grid" />
                <text x={pad.left - 8} y={yOf(tick) + 4} textAnchor="end" className="dv-axis">
                  {short(tick)}
                </text>
              </g>
            ))}
            {chart === "bar"
              ? data.map((item, index) => {
                  const barW = Math.min(56, step * 0.6);
                  const x = pad.left + index * step + (step - barW) / 2;
                  return (
                    <g key={item.label}>
                      <rect x={x} y={yOf(item.value)} width={barW} height={Math.max(0, pad.top + plotH - yOf(item.value))} rx={3} fill={item.color}>
                        <title>{`${item.label}: ${format(item.value, measure?.money)}`}</title>
                      </rect>
                      <text x={x + barW / 2} y={yOf(item.value) - 6} textAnchor="middle" className="dv-val">
                        {short(item.value)}
                      </text>
                    </g>
                  );
                })
              : (
                <>
                  <path
                    d={`M ${data.map((item, index) => `${pad.left + index * step + step / 2} ${yOf(item.value)}`).join(" L ")} L ${pad.left + (data.length - 1) * step + step / 2} ${pad.top + plotH} L ${pad.left + step / 2} ${pad.top + plotH} Z`}
                    className="dv-area"
                  />
                  <polyline points={data.map((item, index) => `${pad.left + index * step + step / 2},${yOf(item.value)}`).join(" ")} className="dv-line" />
                  {data.map((item, index) => (
                    <circle key={item.label} cx={pad.left + index * step + step / 2} cy={yOf(item.value)} r={4} className="dv-dot">
                      <title>{`${item.label}: ${format(item.value, measure?.money)}`}</title>
                    </circle>
                  ))}
                </>
              )}
            {data.map((item, index) => (
              <text key={item.label} x={pad.left + index * step + step / 2} y={height - pad.bottom + 18} textAnchor="middle" className="dv-axis">
                {item.label.length > 14 ? `${item.label.slice(0, 13)}…` : item.label}
              </text>
            ))}
          </svg>
        )}

        <table className="dv-pivot">
          <thead>
            <tr>
              <th>{groupLabel}</th>
              <th className="num">{tx(locale, "Count", "العدد")}</th>
              {measures.map((item) => (
                <th key={item.key} className="num">
                  {item.label}
                </th>
              ))}
              <th className="num">{tx(locale, "Share", "الحصة")}</th>
            </tr>
          </thead>
          <tbody>
            {buckets.map((entry, index) => (
              <tr key={entry.value}>
                <td>
                  <i style={{ background: entry.color }} />
                  {entry.value}
                </td>
                <td className="num">{entry.items.length}</td>
                {measures.map((item) => (
                  <td key={item.key} className="num">
                    {format(entry.items.reduce((sum, row) => sum + item.value(row), 0), item.money)}
                  </td>
                ))}
                <td className="num">
                  <span className="dv-share">
                    <u style={{ width: `${(data[index].value / total) * 100}%`, background: entry.color }} />
                  </span>
                  {Math.round((data[index].value / total) * 100)}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
