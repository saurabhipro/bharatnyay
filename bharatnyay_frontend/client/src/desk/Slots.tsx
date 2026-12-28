import { useState } from 'react';
import { day, parse, SLOTS, slotRange, TODAY, workday, type Case } from './data';
import { useDesk } from './store';

/* Monday of the week that holds a date */
export const monday = (s: string) => { const d = parse(s); return day(-((d.getDay() + 6) % 7), d); };
type Hit = { date: string; slot: number };
/* Odoo's week board: Monday to Friday, sixteen half-hour slots for one arbitrator */
export function Week({ arbitrator, value, pick, mine, open, names = true }: { arbitrator: string; value?: Hit; pick?: (h: Hit) => void; mine?: string; open?: (c: Case) => void; names?: boolean }) {
  const { all, busy: taken } = useDesk(), [from, setFrom] = useState(monday(workday(value?.date || TODAY))), days = [0, 1, 2, 3, 4].map(i => day(i, parse(from))), [one, setOne] = useState(() => Math.max(0, days.indexOf(value?.date || workday(TODAY))));
  /* slots taken by cases this person cannot see */
  const shut = new Set(taken.filter(b => b.arbitrator === arbitrator).map(b => b.date + b.slot)), busy = new Map<string, Case>(); all.forEach(c => c.arbitrator === arbitrator && c.hearings.forEach(h => h.date && !(h.held && !__PREVIEW__) && busy.set(h.date + h.slot, c)));
  const now = new Date(), past = (d: string, i: number) => d < TODAY || (d === TODAY && 9 + i / 2 <= now.getHours() + now.getMinutes() / 60);
  return <div className="dk-week"><div className="dk-week-h"><button type="button" onClick={() => setFrom(day(-7, parse(from)))} aria-label="Previous week">←</button><b>{parse(days[0]).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} – {parse(days[4]).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</b><button type="button" onClick={() => setFrom(day(7, parse(from)))} aria-label="Next week">→</button><span className="dk-key"><i className="free" />Free<i className="busy" />Booked{mine && <><i className="mine" />This case</>}<i className="past" />Not available</span></div>
    <div className="dk-days" role="group" aria-label="Day">{days.map((d, i) => <button key={d} type="button" aria-pressed={one === i} onClick={() => setOne(i)}>{parse(d).toLocaleDateString('en-IN', { weekday: 'short' })}<b>{parse(d).getDate()}</b></button>)}</div>
    <table data-one={one}><thead><tr><th scope="col">Time</th>{days.map((d, i) => <th key={d} scope="col" className={`d${i}${d === TODAY ? ' now' : ''}`}>{parse(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' })}</th>)}</tr></thead><tbody>{SLOTS.map((t, i) => <tr key={t}><th scope="row">{t}</th>{days.map((d, k) => { const c = busy.get(d + i), me = c && c.id === mine, sel = value?.date === d && value.slot === i; return <td key={d} className={`d${k}`}>{c ? (open ? <button type="button" className="busy" onClick={() => open(c)} title={`${c.caseNumber}, ${c.customer}, ${slotRange(i)}`}>{c.caseNumber.slice(8)} {names && c.customer}</button> : <span className={me ? 'mine' : 'busy'}>{me ? 'This case' : 'Booked'}</span>) : shut.has(d + i) && !past(d, i) ? <span className="busy">Not free</span> : past(d, i) || !pick ? <span className={past(d, i) ? 'past' : 'free'} /> : <button type="button" className={`free${sel ? ' sel' : ''}`} aria-pressed={sel} aria-label={`${slotRange(i)}, ${d}`} onClick={() => pick({ date: d, slot: i })}>{sel ? 'Chosen' : ''}</button>}</td>; })}</tr>)}</tbody></table></div>;
}
