import type { CaseFile, DatasetKey, HearingLine } from "@/data/registry";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** One sitting blocks the following hour. */
export const SLOT_MINUTES = 60;
const DAY_START = 9;
const DAY_END = 17;

export type BusySitting = {
  start: Date;
  caseId: string;
  code: HearingLine["code"];
  caseNumber: string;
  customer: string;
};

export type SlotState = "free" | "busy" | "past";

export type Slot = {
  start: Date;
  state: SlotState;
  busy?: BusySitting;
};

/** Sunday–Thursday in the UAE sample, Monday–Friday in the India sample. */
export function workingDays(dataset: DatasetKey): number[] {
  return dataset === "in" ? [1, 2, 3, 4, 5] : [0, 1, 2, 3, 4];
}

export function parseWhen(when: string): Date | null {
  const match = when.match(/(\d{1,2}) ([A-Za-z]{3}) (\d{4}), (\d{1,2}):(\d{2})/);
  if (!match) return null;
  const month = MONTHS.indexOf(match[2]);
  if (month < 0) return null;
  return new Date(Number(match[3]), month, Number(match[1]), Number(match[4]), Number(match[5]));
}

export function formatWhen(date: Date) {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}, ${hours}:${minutes}`;
}

export function formatDay(date: Date) {
  return date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

/** The first working day of the week that contains `date`. */
export function startOfWeek(date: Date, dataset: DatasetKey) {
  const first = workingDays(dataset)[0];
  const cursor = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  cursor.setDate(cursor.getDate() - ((cursor.getDay() - first + 7) % 7));
  return cursor;
}

export function weekDays(start: Date, dataset: DatasetKey) {
  const allowed = new Set(workingDays(dataset));
  const days: Date[] = [];
  for (let offset = 0; offset < 7 && days.length < 5; offset += 1) {
    const day = new Date(start);
    day.setDate(start.getDate() + offset);
    if (allowed.has(day.getDay())) days.push(day);
  }
  return days;
}

/** A sitting occupies the arbitrator only once it is booked or already listed. Placeholder dates do not. */
export function sittingBusy(line: HearingLine) {
  return line.outcome === "Listed" || line.outcome === "Heard" || Boolean(line.booked);
}

export function arbitratorBookings(cases: CaseFile[], arbitrator: string, skip?: { caseId: string; code: HearingLine["code"] }): BusySitting[] {
  const bookings: BusySitting[] = [];
  for (const file of cases) {
    if (!arbitrator || file.arbitrator !== arbitrator) continue;
    for (const line of file.hearings) {
      if (!sittingBusy(line)) continue;
      if (skip && file.id === skip.caseId && line.code === skip.code) continue;
      const start = parseWhen(line.when);
      if (!start) continue;
      bookings.push({ start, caseId: file.id, code: line.code, caseNumber: file.caseNumber, customer: file.customer });
    }
  }
  return bookings;
}

/** The next free working hours for one arbitrator, holding each hour so the results do not clash. */
export function nextFreeSlots(cases: CaseFile[], arbitrator: string, dataset: DatasetKey, count: number, skipCaseId?: string, now = new Date()): Date[] {
  const taken = arbitratorBookings(cases, arbitrator).filter((item) => item.caseId !== skipCaseId);
  const found: Date[] = [];
  const startDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const allowed = new Set(workingDays(dataset));
  for (let offset = 0; offset < 70 && found.length < count; offset += 1) {
    const day = new Date(startDay);
    day.setDate(startDay.getDate() + offset);
    if (!allowed.has(day.getDay())) continue;
    for (const slot of daySlots(day, taken, now)) {
      if (slot.state !== "free") continue;
      found.push(slot.start);
      taken.push({ start: slot.start, caseId: skipCaseId ?? "", code: "hearing_1", caseNumber: "", customer: "" });
      if (found.length === count) break;
    }
  }
  return found;
}

/** The panel member whose first free hour is soonest. */
export function earliestArbitrator(cases: CaseFile[], names: string[], dataset: DatasetKey, skipCaseId?: string, now = new Date()) {
  let best: { name: string; slots: Date[] } | null = null;
  for (const name of names.filter(Boolean)) {
    const slots = nextFreeSlots(cases, name, dataset, 3, skipCaseId, now);
    if (!slots[0]) continue;
    if (!best || slots[0].getTime() < best.slots[0].getTime()) best = { name, slots };
  }
  return best;
}

export function daySlots(day: Date, bookings: BusySitting[], now = new Date()): Slot[] {
  const slots: Slot[] = [];
  for (let hour = DAY_START; hour < DAY_END; hour += 1) {
    const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, 0, 0, 0);
    const end = start.getTime() + SLOT_MINUTES * 60 * 1000;
    if (start.getTime() <= now.getTime()) {
      slots.push({ start, state: "past" });
      continue;
    }
    const busy = bookings.find((item) => item.start.getTime() < end && item.start.getTime() + SLOT_MINUTES * 60 * 1000 > start.getTime());
    slots.push(busy ? { start, state: "busy", busy } : { start, state: "free" });
  }
  return slots;
}
