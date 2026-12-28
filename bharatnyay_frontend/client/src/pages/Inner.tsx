import { useHearing } from '../context/HearingContext';
import { ABOUT, AI, CAPABILITIES, CLAUSE, COMPANY, CONTACT, EFILING, EXCLUSION, INTRO, LEGAL, LEGALS, ODR, OFFERS, PANEL, PROVIDES, SERVICES, TRANSPARENCY, VHEAR, WORKFLOW } from '../content/site';
import { CasePath } from '../components/CasePath';
import { Spot } from '../components/Companion';
import { InquiryForm } from '../components/InquiryForm';
import { Page } from '../components/Page';
import { PinSplit } from '../components/PinSplit';
import { Aside, Btn, InkText, Lines, Next, Reveal, Sec, Terms, Up } from '../components/ui';
import { Link, useRouter } from '../lib/router';
import { asset } from '../lib/util';

const Model = ({ n }: { n: string }) => <img className="model" src={asset(`model/n${n}.webp`)} alt="" />;

const Watch = ({ id }: { id: string }) => { const open = useHearing(); return <div className="acts"><Btn kind="text" icon="▸" onClick={() => open(id)}>Watch it in a demo hearing</Btn></div>; };

export const Features = () => <Page eye="Platform · ODR process" h="Platform features mapped to the ODR process" lead={INTRO} model={<Model n="06" />}>
  <section className="offers wrap"><InkText>{PROVIDES}</InkText><Up><Lines cols={3} n items={OFFERS} /></Up></section>
  <PinSplit items={[
    { id: 'efiling', img: 's1', eye: 'E-Filing', h: 'E-Filing and Case Management', body: <><p className="lede"><strong>E-Filing and Case Vetting. </strong>{EFILING}</p><ol className="steps">{WORKFLOW.map(([t, d]) => <li key={t}><strong>{t}</strong>{d}</li>)}</ol><Watch id="filing" /></> },
    { id: 'hearings', img: 's4', eye: 'Hearings', h: 'Virtual Hearings', body: <><p className="lede">{VHEAR.p}</p><Lines items={VHEAR.li} /><Watch id="hearing" /></> },
    { id: 'ai', img: 'x2', eye: 'Automation', h: 'AI-Assisted Support', body: <><p className="lede">{AI.p}</p><Lines items={AI.li} /><Aside h="Not for decisions">{AI.never}</Aside><Watch id="ai" /></> },
    { id: 'visibility', img: 's3', eye: 'Visibility', h: 'Transparency and Performance Monitoring', body: <><p className="lede"><strong>Interim Updates and Case Visibility. </strong>{TRANSPARENCY.p}</p><Lines items={TRANSPARENCY.li} /><Watch id="track" /></> },
  ]} />
  <section className="excl wrap"><Up><Aside h="Exclusions">{EXCLUSION}</Aside></Up></section>
  <Next h="Explore how BharatNyay maps each feature to your ODR programme."><Btn to="/how-it-works">How it works</Btn><Btn kind="text" to="/odr/what-is">What is ODR?</Btn></Next>
</Page>;

export const HowItWorks = () => <Page img="x0" eye="Operating model" h="How BharatNyay supports the ODR process" lead={INTRO}>
  <section className="offers wrap"><InkText>{PROVIDES}</InkText><Up><Lines cols={3} items={OFFERS} /></Up></section>
  <section className="case wrap"><Up className="case-h"><h2>E-Filing and Case Vetting</h2><p className="lede">{EFILING}</p></Up><CasePath items={WORKFLOW} /></section>
  <Sec id="hear" dark eye="Hearings" h="Virtual Hearings" p={VHEAR.p}><Lines items={VHEAR.li} /></Sec>
  <Sec eye="Automation" h="AI-Assisted Support" p={AI.p}><Lines cols={2} items={AI.li} /><Aside h="Not for decisions">{AI.never}</Aside></Sec>
  <Reveal img="s4" />
  <Sec eye="Visibility" h="Transparency and Performance Monitoring" p={<><strong>Interim Updates and Case Visibility. </strong>{TRANSPARENCY.p}</>}><Lines items={TRANSPARENCY.li} /><Aside h="Exclusions">{EXCLUSION}</Aside></Sec>
  <Next h="See how each capability fits your operating model end to end."><Btn to="/features">Platform features</Btn><Btn kind="text" to="/odr/arbitration">ODR proceedings</Btn></Next>
</Page>;

export const WhatIsOdr = () => <Page img="s5" eye="Education · Foundations" h="What is Online Dispute Resolution?" lead={ODR.lead} jump={[['india', 'India context'], ['modalities', 'Modalities'], ['run', 'How proceedings run'], ['caps', 'Capabilities'], ['services', 'Core services'], ['why', 'Why now']]}>
  <Sec id="india" eye="India" h="Codified flexibility (India context)" p={ODR.india[0]}><Lines items={ODR.india.slice(1)} /></Sec>
  <section id="modalities" className="duo" data-tone="dark"><div className="wrap"><Up><h2>Mediation · conciliation · arbitration</h2><p className="lede">{ODR.modalP}</p></Up><div>{ODR.modal.map(([t, d], i) => <Up key={t} d={i * 0.08}><h3>{t}</h3><p>{d}</p><Btn kind="text" to={i ? '/odr/arbitration' : '/odr/mediation'}>Open the rules</Btn></Up>)}</div></div></section>
  <section id="run" className="case wrap"><Up className="case-h"><h2>How ODR proceedings run: e‑filing and case management</h2><p className="lede"><strong>E-Filing and Case Vetting. </strong>{EFILING}</p></Up><CasePath items={WORKFLOW} /></section>
  <Sec id="caps" eye="Capabilities" h="Platform capabilities on BharatNyay" p={ODR.capP}><Terms items={CAPABILITIES} /></Sec>
  <Reveal img="s3" />
  <Sec id="services" eye="Platform" h="Core online ODR services on BharatNyay" p={PROVIDES}><Terms items={SERVICES} /><Aside h="Exclusions">{EXCLUSION}</Aside></Sec>
  <Sec id="why" eye="Why now" h="Why digital modality matters now" p={ODR.why}><Lines items={ODR.whyLi} /><Aside h="Disclaimer">{ODR.note}</Aside></Sec>
  <Next h="Read the procedural rules for each modality."><Btn to="/odr/arbitration">Arbitration rules</Btn><Btn kind="text" to="/odr/mediation">Mediation & Conciliation rules</Btn><Btn kind="text" to="/features">How BharatNyay maps here</Btn></Next>
</Page>;

export const ModelClause = () => <Page eye="Education · Agreements" h="Model ODR clauses for lending contracts" lead={CLAUSE.lead} model={<Spot className="s-open" />}>
  <section className="clause" data-tone="dark"><div className="wrap"><p className="eye">Sample clause (illustrative only)</p><blockquote>{CLAUSE.sample.split(/(\[[^\]]+\])/).map((t, i) => (t[0] === '[' ? <mark key={i}>{t}</mark> : t))}</blockquote><p className="lede">{CLAUSE.sampleP}</p></div></section>
  <Sec id="check" eye="Checklist" h="Counsel-led drafting bullets" p={CLAUSE.checkP}><Terms n items={CLAUSE.check} /></Sec>
  <Reveal img="x3" />
  <Next h="Pair clause design with platform features and procedural rules."><Btn to="/odr/arbitration">Procedural rules</Btn><Btn kind="text" to="/contactus">Book clause workshop</Btn></Next>
</Page>;

export const About = () => <Page img="s0" eye="#ResolveWithODR" h="Building India’s governed resolution fabric, digitally." lead={ABOUT.lead}>
  <section className="wrap stats-s"><Up><dl className="nums">{ABOUT.stats.map(([a, b]) => <div key={b}><dd>{a}</dd><dt>{b}</dt></div>)}</dl></Up></section>
  <section className="panel wrap" id="panel"><Up className="case-h"><h2>Our empanelled arbitrators</h2><p className="lede">{ABOUT.panelP}</p></Up><ul>{PANEL.map((a, i) => <li key={a.n}><Up d={(i % 3) * 0.06}><div className="ph">{a.img ? <img src={asset(`img/${a.img}.jpg`)} loading="lazy" alt={a.n} /> : <span aria-hidden>HC</span>}</div><h3>{a.n}</h3><p className="role">{a.r}, {a.c}</p><p>{a.p}</p></Up></li>)}</ul></section>
  <Sec eye="Platform" h="Single source-of-truth dossiers" p={ABOUT.dossierP}><Lines items={ABOUT.dossier} /><p className="small">General education lives on dedicated pages — start with <Link className="lnk" to="/odr/what-is">What is ODR?</Link></p></Sec>
  <Sec dark eye="BharatNyay ODR" h="Deployment snapshot" p={ABOUT.cover}><Terms items={ABOUT.snap} /><Btn kind="text" to="/features">Platform tour</Btn></Sec>
  <Sec eye="Governance" h="Institutional coherence" p={ABOUT.governance[0]}><Aside h="Next step">{ABOUT.governance[1]}</Aside><Btn kind="text" to="/odr/model-clause">Open clause playbook</Btn></Sec>
  <Sec eye="Standards" h="Standards worth rehearsing here" p={ABOUT.standards}><Lines items={ABOUT.standardsLi} /><Btn kind="text" to="/features">Explore platform safeguards</Btn></Sec>
  <Reveal img="x1" />
  <Sec eye="Programmes" h="Built for governed dispute programmes" p={ABOUT.programmeP}><Lines items={ABOUT.programme} /></Sec>
  <Next h="Start a conversation" p={ABOUT.talk}><Btn to="/contactus">Speak with our team</Btn></Next>
</Page>;

export const Contact = () => <Page short eye="Get in touch" h={`Contact ${COMPANY.name}`} lead={CONTACT.lead} model={<Model n="10" />}>
  <section className="contact wrap"><div><h2>Send us a message</h2><p className="lede">{CONTACT.p}</p><dl className="office"><div><dt>Email</dt><dd><a className="lnk" href={`mailto:${COMPANY.support}`}>{COMPANY.support}</a></dd></div><div><dt>Company</dt><dd>{COMPANY.legal}</dd></div><div><dt>Registered Office</dt><dd>{COMPANY.office}</dd></div><div><dt>CIN</dt><dd>{COMPANY.cin}</dd></div></dl><p className="small">{CONTACT.about}</p><p className="small">Prefer to explore first? Read our <Link className="lnk" to="/features">platform features</Link> or <Link className="lnk" to="/how-it-works">how it works</Link>.</p></div><InquiryForm /></section>
</Page>;
const Solo = (p: { eye: string; h: string; lead: string; aside: React.ReactNode; n: string }) => <Page short eye={p.eye} h={p.h} lead={p.lead} aside={<div className="acts">{p.aside}</div>} model={<Model n={p.n} />} />;
export const Thanks = () => <Solo n="06" eye="Contact" h="Thank you!" lead="Your message has been sent successfully. Our team will get back to you shortly." aside={<><Btn to="/">Back to homepage</Btn><Btn kind="text" to="/features">Explore platform</Btn></>} />;
export const NotFound = () => <Solo n="02" eye="404" h="This page does not exist" lead="The address may have changed with the new website." aside={<><Btn to="/">Back to homepage</Btn><Btn kind="text" to="/contactus">Contact us</Btn></>} />;

export const Legal = () => { const { path } = useRouter(), L = LEGALS[path]; return <Page short eye={L.eye} h={L.h} lead={L.lead} aside={<p className="small">Last updated · June 2026</p>}>
  <nav className="tabs wrap" aria-label="Legal pages">{LEGAL.map(l => <Link key={l.to} to={l.to}>{l.label}</Link>)}</nav>
  {L.blocks.map(b => <Sec key={b.id} id={b.id} eye={b.eye} h={b.h} p={b.p}>{(b.terms || b.li || b.paras || b.note) && <>{b.terms && <Terms items={b.terms} />}{b.li && <Lines items={b.li} />}{b.paras && <div className="paras">{b.paras.map(p => <p key={p}>{p}</p>)}</div>}{b.note && <Aside h={b.note[0]}>{b.note[1]}</Aside>}</>}</Sec>)}
  <Next h={L.next}>{path === '/cookie-policy' ? <><Btn to="/privacy-policy">Privacy Policy</Btn><Btn kind="text" to="/terms-and-conditions">Terms & Conditions</Btn></> : path === '/privacy-policy' ? <><Btn to="/cookie-policy">Cookie Policy</Btn><Btn kind="text" href={`mailto:${COMPANY.privacy}`}>{COMPANY.privacy}</Btn></> : <><Btn to="/privacy-policy">Privacy Policy</Btn><Btn kind="text" to="/contactus">Contact us</Btn></>}</Next>
</Page>; };
