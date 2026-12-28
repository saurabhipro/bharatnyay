import { STAGES, TIMES, WHY } from '../content/more';
import { COMMUNICATION, SNAPSHOT, STATS, WORKFLOW } from '../content/site';
import { CasePath } from '../components/CasePath';
import { Spot } from '../components/Companion';
import { Curve } from '../components/Curve';
import { Journey } from '../components/Journey';
import { Shelf } from '../components/Shelf';
import { CardDrum, FlipContact, RolesRing, StoryStack } from '../components/Round';
import { Btn, InkText, Lines, Reveal, Rise, Up } from '../components/ui';

export default function Home() {
  return <main>
    <Journey />
    <section className="state wrap"><Spot className="s-state" /><InkText>BharatNyay delivers structured Arbitration, Mediation, and Conciliation — with confidential case management, digital evidence, and transparent procedural workflows.</InkText><div className="acts"><Btn to="/odr/what-is">What is ODR?</Btn><Btn kind="text" to="/features">Platform fit</Btn></div>
      <Up><dl className="nums">{STATS.map(([a, b]) => <div key={b}><dd>{a}</dd><dt>{b}</dt></div>)}</dl></Up><Up><Lines cols={4} items={SNAPSHOT} /></Up></section>
    <section className="why wrap"><Up className="why-h"><p className="eye">Why settle online</p><Rise>The same fairness, without the distance</Rise></Up><dl>{WHY.map(([t, d], i) => <Up key={t} d={i * 0.06}><dt>{t}</dt><dd>{d}</dd></Up>)}</dl></section>
    <Curve title="Platform Features Mapped to the ODR Process" sub="Ten short sittings, each on one part of the platform. Choose a scene to step into a demonstration hearing." />
    <section className="wrap comm"><Up><p><strong>{COMMUNICATION.title}.</strong> {COMMUNICATION.line}</p><Btn kind="text" to="/features">Full feature briefing</Btn></Up></section>
    <section className="case wrap"><Up className="case-h"><Rise>E-Filing and Case Management</Rise><div><p className="lede">From case initiation and vetting through hearings to resolution and outcome — transparent milestones at every step.</p><Btn kind="text" to="/how-it-works">Deep dive on timings</Btn></div></Up><CasePath items={WORKFLOW.map(([t], i) => [t, STAGES[i].p])} tags={STAGES.map(s => s.tag)} /></section>
    <section className="times wrap" aria-label="Time limits"><Up className="case-h"><Rise>Every stage has a clock</Rise><p className="lede">These limits come straight from the Standard Operating Procedures, so both sides know what happens next and by when.</p></Up><ol>{TIMES.map(([n, u, t, r], i) => <Up key={t} d={i * 0.07}><li><p><b>{n}</b>{u}</p><span>{t}</span><small>{r.replace('A ', 'Arbitration Rule ').replace('M ', 'Conciliation Rule ')}</small></li></Up>)}</ol></section>
    <Reveal img="x4" />
    <Shelf />
    <RolesRing />
    <StoryStack />
    <CardDrum />
    <FlipContact />
  </main>;
}
