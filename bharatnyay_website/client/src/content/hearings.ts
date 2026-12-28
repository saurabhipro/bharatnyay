/* Demonstration hearings opened from the gallery. Roles only, no real people or cases. Facts follow the Odoo site and the two SOPs. */
export type Role = 'Arbitrator' | 'Conciliator' | 'Claimant’s counsel' | 'Respondent’s counsel' | 'Case manager' | 'Registry';
export type Beat = { r: Role; cam: string; t: string; x?: number };
export type Exhibit = { t: string; rows: string[][] };
export type Hearing = { id: string; room: string; tag: string; title: string; line: string; img: string; beats: Beat[]; exhibits: Exhibit[]; rule: string; to: [string, string] };
const ARB = '/odr/arbitration', MED = '/odr/mediation';
export const HEARINGS: Hearing[] = [
  { id: 'case', room: 'Session 01', tag: 'Workflow', title: 'Secure case management', img: 'x2', line: 'Confidential case management, digital evidence submission, transparent workflows, and neutral adjudication in accordance with applicable laws.', rule: 'Arbitration Rules 2.5, 4.3, 19', to: ['/features', 'Platform features'],
    beats: [
      { r: 'Case manager', cam: 'x2', t: 'Good morning. Every dispute on BharatNyay gets its own Case: a private workspace with a unique ID. Everything that follows happens inside it.', x: 0 },
      { r: 'Claimant’s counsel', cam: 'y7', t: 'So our filings, the other side’s replies, the evidence and the hearing dates all sit in one place, instead of in a long chain of emails.' },
      { r: 'Case manager', cam: 'y6', t: 'Exactly. Access depends on your role. Parties see their own case. Arbitrators see the cases they are appointed to. Outsiders see nothing at all.', x: 1 },
      { r: 'Arbitrator', cam: 's3', t: 'And what is filed stays confidential. Even the existence of the arbitration may not be disclosed, unless the law requires it.' },
      { r: 'Case manager', cam: 'y0', t: 'Each step leaves an entry in the audit trail, so anyone entitled to check the record can see what was filed, by whom and when.' } ],
    exhibits: [{ t: 'Inside a Case', rows: [['Filings', 'Request, response, claim, defence'], ['Evidence', 'Documents, statements, reports'], ['Hearings', 'Dates, links, attendance'], ['Messages', 'All correspondence, in order'], ['Outcome', 'Award or settlement']] }, { t: 'Who can see what', rows: [['Parties and their lawyers', 'Their own case'], ['Arbitrator or conciliator', 'Cases they are appointed to'], ['Case team (SME)', 'Administration and progress'], ['Everyone else', 'No access']] }] },
  { id: 'filing', room: 'Session 02', tag: 'E-Filing', title: 'E-Filing & case vetting', img: 's1', line: 'Seamless electronic filing and preliminary scrutiny of cases, ensuring procedural compliance and efficient case administration.', rule: 'Arbitration Rule 4', to: ['/how-it-works', 'How it works'],
    beats: [
      { r: 'Registry', cam: 's1', t: 'A case starts with a Request for Arbitration, sent to the case team by email or phone. Let me show you what it must contain.', x: 0 },
      { r: 'Claimant’s counsel', cam: 'y7', t: 'We have the loan agreement with its arbitration clause, the Respondent’s contact details, a summary of the dispute and an estimate of its value.' },
      { r: 'Registry', cam: 'y6', t: 'Then we vet it. We check that the request is complete and that there is an agreement to arbitrate, or a confirmation that both sides will sign one.', x: 1 },
      { r: 'Claimant’s counsel', cam: 'y4', t: 'And when does the arbitration officially begin?' },
      { r: 'Registry', cam: 's1', t: 'On the date we receive the complete request. From that moment you and your lawyers have access to the Case on the Portal.' } ],
    exhibits: [{ t: 'Request for Arbitration', rows: [['1', 'A demand that the dispute be referred to arbitration'], ['2', 'The arbitration agreement, or a confirmation to sign one'], ['3', 'Names and contact details of every party and lawyer'], ['4', 'A summary and an estimated value'], ['5', 'A confirmation that the fees will be paid']] }, { t: 'What vetting checks', rows: [['Complete', 'Nothing missing from the request'], ['Agreement', 'A basis to arbitrate exists'], ['Contacts', 'The other side can be served'], ['Result', 'The Case is opened on the Portal']] }] },
  { id: 'notice', room: 'Session 03', tag: 'Service', title: 'Notice & service', img: 'y6', line: 'Notices sent by tracked email, messaging and post, with proof of delivery stored securely on the Portal.', rule: 'Arbitration Rules 5 and 6', to: [ARB, 'Arbitration Rules'],
    beats: [
      { r: 'Registry', cam: 'y6', t: 'Once the request is valid, we notify the Respondent. The Notice goes out by tracked email, fax, WhatsApp and post, so it is hard to miss.', x: 0 },
      { r: 'Arbitrator', cam: 's3', t: 'How will I know that the Respondent actually received it?' },
      { r: 'Registry', cam: 's1', t: 'Proof of delivery is stored on the Portal. The Notice also explains how the Respondent can open the Case and log in.' },
      { r: 'Respondent’s counsel', cam: 'y4', t: 'We then have fourteen days to respond. We can admit or deny the claims, set out our defence and bring a counterclaim. If we need longer, we apply.', x: 1 },
      { r: 'Arbitrator', cam: 'y3', t: 'And if a party refuses the Notice, or never registers, the arbitration can proceed without them. Silence does not stop the case.' } ],
    exhibits: [{ t: 'How the Notice is sent', rows: [['Email', 'Tracked'], ['Fax and WhatsApp', 'To the details given'], ['Post', 'Speed post or registered post'], ['Proof', 'Stored on the Portal']] }, { t: 'The Response', rows: [['14 days', 'To serve a full Response'], ['4 days', 'To say you will defend without one'], ['Include', 'Admissions, denials, defence'], ['Optional', 'A counterclaim, with its value']] }] },
  { id: 'hearing', room: 'Session 04', tag: 'Hearings', title: 'Virtual hearings', img: 's4', line: 'Video-enabled hearing rooms, secure party participation, real-time document sharing, and accessibility from any location.', rule: 'Arbitration Rules 17, 18 and 21', to: ['/how-it-works', 'How it works'],
    beats: [
      { r: 'Arbitrator', cam: 's3', t: 'Good morning, everyone. We are on the Portal today, as the rules provide. Counsel, please confirm that you can see and hear us clearly.' },
      { r: 'Claimant’s counsel', cam: 's1', t: 'Confirmed. I am joining from Pune and my client is in Nagpur. We are sharing the repayment schedule on screen now.', x: 0 },
      { r: 'Respondent’s counsel', cam: 'y4', t: 'We can see it. Our client would like to give evidence by video from home, so no one needs to travel.' },
      { r: 'Arbitrator', cam: 'y3', t: 'That is fine. Nobody may record without permission from the other side and the tribunal, and only people involved in the case may attend.', x: 1 },
      { r: 'Case manager', cam: 's4', t: 'If a party truly needs a hearing in person, they can apply with reasons. Otherwise every sitting takes place here, by video or audio.' } ],
    exhibits: [{ t: 'In the hearing room', rows: [['Video and audio', 'Joint sessions from anywhere'], ['Screen sharing', 'Documents shown in real time'], ['Chat', 'Messages and document exchange'], ['Calendar', 'Dates visible to everyone'], ['Storage', 'The hearing bundle, always at hand']] }, { t: 'Ground rules', rows: [['Attendance', 'Parties to the case only'], ['Recording', 'With permission only'], ['Language', 'English, unless agreed otherwise'], ['In person', 'On application, with reasons']] }] },
  { id: 'evidence', room: 'Session 05', tag: 'Evidence', title: 'Evidence & documents', img: 'y2', line: 'Digital evidence submission with an immutable audit trail, shared in real time with everyone entitled to see it.', rule: 'Arbitration Rules 13 to 16, 18.7', to: [ARB, 'Arbitration Rules'],
    beats: [
      { r: 'Claimant’s counsel', cam: 'x2', t: 'We file our Statement of Claim with the facts, the legal grounds and the relief we ask for. The supporting documents are attached.', x: 0 },
      { r: 'Respondent’s counsel', cam: 'y4', t: 'Our Statement of Defence answers each point. We also attach a witness statement, signed electronically.' },
      { r: 'Arbitrator', cam: 'y2', t: 'The witness may take the stand. I decide what is admissible, what is relevant and how much weight to give it.', x: 1 },
      { r: 'Respondent’s counsel', cam: 'y7', t: 'We ask the tribunal to direct the Claimant to produce the call records mentioned in paragraph nine.' },
      { r: 'Arbitrator', cam: 'y1', t: 'So ordered. The rules let me direct a party to produce documents at any time. Please upload them to the Case.' } ],
    exhibits: [{ t: 'What each side files', rows: [['Claim', 'Facts, legal grounds, relief, amounts'], ['Defence', 'Facts, submissions, counterclaim'], ['Witnesses', 'Signed statements of fact'], ['Experts', 'Reports, on the tribunal’s timetable']] }, { t: 'The tribunal can', rows: [['Decide', 'Admissibility, relevance and weight'], ['Order', 'Documents or inspection of property'], ['Appoint', 'An independent expert'], ['Grant', 'Interim relief, with security if needed']] }] },
  { id: 'neutral', room: 'Session 06', tag: 'Adjudication', title: 'Neutral adjudication', img: 'y1', line: 'Impartial proceedings conducted in accordance with applicable laws, with disclosure, challenge and equal treatment built in.', rule: 'Arbitration Rules 7 to 10', to: ['/about', 'Meet the arbitrators'],
    beats: [
      { r: 'Case manager', cam: 'y1', t: 'We appoint arbitrators from the Bharat Nyay Panel. We look at the dispute, the location of the parties, qualifications and availability.', x: 0 },
      { r: 'Arbitrator', cam: 's3', t: 'Before I accept, I confirm on the Portal that I am independent, impartial and available. If anything changes, I must disclose it at once.' },
      { r: 'Respondent’s counsel', cam: 'y4', t: 'And if we have a genuine concern about the arbitrator?' },
      { r: 'Case manager', cam: 'y6', t: 'You have five days to challenge, with your grounds. The case team decides within five days and can replace the arbitrator.', x: 1 },
      { r: 'Arbitrator', cam: 'y3', t: 'One rule protects everybody: no private contact with the tribunal about the dispute. What one side tells me, the other side hears too.' } ],
    exhibits: [{ t: 'Choosing an arbitrator', rows: [['Dispute', 'Its nature and circumstances'], ['Parties', 'Nationality and location'], ['Expertise', 'Any agreed qualifications'], ['Time', 'Able to act promptly'], ['Neutrality', 'Independent and impartial']] }, { t: 'If you challenge', rows: [['5 days', 'To object, stating grounds'], ['Suggest', 'An alternative arbitrator'], ['5 days', 'For the decision'], ['Result', 'Confirmed or replaced']] }] },
  { id: 'ai', room: 'Session 07', tag: 'Automation', title: 'AI-assisted support', img: 'y7', line: 'Administrative assistance for data organization, document retrieval, workflow automation, and scheduling — not decision-making.', rule: 'Platform policy', to: ['/features', 'Platform features'],
    beats: [
      { r: 'Case manager', cam: 'y7', t: 'You may have heard that we use artificial intelligence. Here is exactly where it helps, and where it stops.', x: 0 },
      { r: 'Claimant’s counsel', cam: 'x2', t: 'It sorted four hundred pages of statements into categories, so we could find the right document in seconds.' },
      { r: 'Respondent’s counsel', cam: 'y4', t: 'That is useful. But does it have any say in who wins?' },
      { r: 'Arbitrator', cam: 's3', t: 'None. AI does not take part in decision-making, adjudication or determining the outcome. Those belong to me, and I sign my name to them.', x: 1 },
      { r: 'Case manager', cam: 'y0', t: 'So the routine work gets faster, and the judgement stays human.' } ],
    exhibits: [{ t: 'What AI does', rows: [['Organises', 'Case data'], ['Categorises', 'Documents, for quick retrieval'], ['Automates', 'Routine workflow steps'], ['Assists', 'Scheduling and procedure']] }, { t: 'What AI never does', rows: [['Decide', 'Any issue in the dispute'], ['Adjudicate', 'Facts or law'], ['Determine', 'The outcome']] }] },
  { id: 'settle', room: 'Session 08', tag: 'Settlement', title: 'Conciliation room', img: 'y4', line: 'Settlement-focused neutral assistance, with breakout rooms for private talks and full protection for what is said.', rule: 'Mediation & Conciliation Rules 10 to 16', to: [MED, 'Conciliation Rules'],
    beats: [
      { r: 'Conciliator', cam: 'y4', t: 'Welcome. I am not here to decide who is right. I am here to help you find terms that you can both accept.' },
      { r: 'Claimant’s counsel', cam: 's1', t: 'We are willing to discuss the penalty charges, but we are concerned that an offer today could be used against us later.' },
      { r: 'Conciliator', cam: 'y5', t: 'It cannot. Offers, admissions and proposals made here may not be relied on in arbitration or in court without the other side’s consent.', x: 0 },
      { r: 'Respondent’s counsel', cam: 'y7', t: 'Then we would like a few minutes in a breakout room with our client.' },
      { r: 'Conciliator', cam: 'y4', t: 'Of course. If we agree, I can help draft the settlement. Once signed it is final and binding, with the same status as an award on agreed terms.', x: 1 } ],
    exhibits: [{ t: 'Protected discussions', rows: [['Suggestions', 'Views on a possible settlement'], ['Admissions', 'Anything conceded here'], ['Proposals', 'Made by the conciliator'], ['Willingness', 'To accept a proposal']] }, { t: 'From talk to agreement', rows: [['1', 'The conciliator drafts possible terms'], ['2', 'Both sides comment'], ['3', 'Terms are reworked'], ['4', 'The parties sign'], ['5', 'The conciliator authenticates it']] }] },
  { id: 'track', room: 'Session 09', tag: 'Visibility', title: 'Transparency & monitoring', img: 'y0', line: 'Real-time status updates, procedural milestone visibility, case progress monitoring, and performance tracking.', rule: 'Arbitration Rules 6, 8 to 10, 24', to: ['/how-it-works', 'How it works'],
    beats: [
      { r: 'Case manager', cam: 'y0', t: 'From here you can see the whole case at once: what is done, what comes next and who has to act.' },
      { r: 'Claimant’s counsel', cam: 'y7', t: 'Our client used to call every week for an update. Now they log in and see the status for themselves.' },
      { r: 'Case manager', cam: 'y6', t: 'Each stage has its own clock. When a time limit applies, both sides see the same date.', x: 0 },
      { r: 'Arbitrator', cam: 'y3', t: 'I keep an eye on it too. The aim is a final Award within twelve months. If I need longer, I must tell everyone, with reasons.' },
      { r: 'Case manager', cam: 'x4', t: 'Lenders with many cases get the same view across their portfolio, with records ready for supervisory review.', x: 1 } ],
    exhibits: [{ t: 'Time limits you can see', rows: [['14 days', 'Response to the request'], ['5 days', 'Agree on a sole arbitrator'], ['7 days', 'Appoint the tribunal'], ['5 days', 'Challenge an arbitrator'], ['12 months', 'Target for the final Award']] }, { t: 'On the record', rows: [['Status', 'Updated in real time'], ['Milestones', 'Visible to every party'], ['Communications', 'Kept with the case'], ['Performance', 'Timelines tracked']] }] },
  { id: 'award', room: 'Session 10', tag: 'Outcome', title: 'Award & outcome', img: 'y3', line: 'A written, reasoned and signed Award, released on the Portal, with a clear window for corrections.', rule: 'Arbitration Rules 23 to 27', to: [ARB, 'Arbitration Rules'],
    beats: [
      { r: 'Arbitrator', cam: 'y3', t: 'I have heard both sides, and I now declare the proceedings closed. No further evidence will be taken unless I ask for it.' },
      { r: 'Arbitrator', cam: 'y1', t: 'My Award will be in writing, with detailed reasons, and it will carry my signature.', x: 0 },
      { r: 'Case manager', cam: 'y6', t: 'We review the form of the Award, never the decision itself, and then release it to both parties on the Portal.' },
      { r: 'Respondent’s counsel', cam: 'y4', t: 'What if there is a mistake in the calculation?' },
      { r: 'Arbitrator', cam: 's3', t: 'Ask within fourteen days. Clerical and computation errors can be corrected, and a claim that was missed can be decided in an additional Award.', x: 1 } ],
    exhibits: [{ t: 'Every Award', rows: [['Written', 'And signed by the tribunal'], ['Reasoned', 'With detailed reasons'], ['Reviewed', 'For form, by the case team'], ['Released', 'To the parties, on the Portal'], ['Confidential', 'With narrow exceptions']] }, { t: 'After the Award', rows: [['14 days', 'To request a correction'], ['14 days', 'To ask for an additional Award'], ['Enforcement', 'In a court of competent jurisdiction'], ['Settled?', 'It can be recorded as a consent Award']] }] },
];
/* where each role sits: the picture used for their video tile */
export const SEAT: Record<string, string> = { Arbitrator: 's3', Conciliator: 'y3', 'Claimant’s counsel': 's1', 'Respondent’s counsel': 'y4', 'Case manager': 'y6', Registry: 'y6' };
