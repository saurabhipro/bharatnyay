import { useId, useState } from 'react';
import { Btn, Rise, Up } from './ui';
export function Faq({ items }: { items: { q: string; a: string; r: string }[] }) {
  const [at, set] = useState(0), id = useId();
  return <section className="faq wrap" id="questions"><Up className="faq-h"><p className="eye">Questions</p><Rise>What people ask before they file</Rise><p className="lede">Short answers, with the rule behind each one. They explain the process and are not legal advice.</p><Btn kind="text" to="/contactus">Ask us something else</Btn></Up>
    <div>{items.map((f, i) => <div key={f.q} className={`qa${at === i ? ' on' : ''}`}><h3><button type="button" aria-expanded={at === i} aria-controls={id + i} onClick={() => set(at === i ? -1 : i)}>{f.q}<i aria-hidden /></button></h3><div id={id + i} className="qa-a" inert={at !== i}><div><p>{f.a}</p><small>{f.r}</small></div></div></div>)}</div></section>;
}
