/* Longer descriptions for the home page. Facts are from the Bharat Nyay SOPs (in force 22 June 2026); rule numbers are cited. A = Arbitration Rules, M = Mediation & Conciliation Rules. */
export const WHY = [
  ['No travel', 'Filing, hearings, evidence and the final outcome all happen on the Portal. A borrower in one state and a lender in another can be heard on the same morning.'],
  ['Clear time limits', 'Each stage has a time limit set by the rules: days to appoint a neutral, 14 days to respond, a 12-month target for the Award.'],
  ['A neutral you can question', 'Arbitrators and conciliators declare their independence before they begin. If you have a real concern, you can challenge the appointment.'],
  ['A record that holds up', 'Every filing and notice is stored with the case, with an audit trail that supports supervisory review and enforcement.'],
];
export const STAGES: { p: string; tag: string }[] = [
  { tag: 'Day 0', p: 'You send a request with the claim, the agreement, contact details and an estimated value. Arbitration starts on the day the complete request arrives.' },
  { tag: 'Notice', p: 'The case team checks the request, opens the Case and serves the Notice by email, messaging and post, with proof of delivery on file.' },
  { tag: 'Scheduling', p: 'An independent neutral is appointed, confirms that there is no conflict and sets the timetable with the parties.' },
  { tag: 'On file', p: 'Each side files its statements, documents and witness evidence on the Portal. Electronic signatures are accepted.' },
  { tag: 'In session', p: 'Both sides are heard by video or audio, with documents on screen. Only people involved in the case may attend.' },
  { tag: 'Release', p: 'A signed settlement or a reasoned Award is released on the Portal. There are 14 days to ask for corrections to an Award.' },
];
export const ROLE_MORE: Record<string, string[]> = {
  Borrowers: ['Join from your phone, with no court visit', 'See the same documents and dates as the lender', 'Bring a lawyer, or represent yourself'],
  'Lenders & NBFCs': ['File and follow many cases in one place', 'Proof of service stored with every case', 'Clause language for new agreements'],
  Neutrals: ['Accept appointments and declare independence online', 'Pleadings, evidence and hearings in one workspace', 'Issue directions and Awards on the Portal'],
  'Regulators / audit': ['A dated trail of filings, notices and orders', 'Time limits visible at each stage', 'No AI involvement in any decision'],
};
export const TIMES = [['2', 'days', 'Conciliator appointed', 'M 6.1'], ['5', 'days', 'Parties agree on a sole arbitrator', 'A 8.2'], ['7', 'days', 'Tribunal appointed', 'A 9.1'], ['14', 'days', 'Respondent’s answer', 'A 6.2'], ['14', 'days', 'Corrections to the Award', 'A 25.1'], ['12', 'months', 'Target for the final Award', 'A 24.2']];
export const FAQ: { q: string; a: string; r: string }[] = [
  { q: 'Is an online Award really enforceable?', a: 'Yes. Awards are made under the Arbitration & Conciliation Act, 1996, and can be enforced before courts of competent jurisdiction in India. The Award is in writing, gives detailed reasons and is signed by the tribunal.', r: 'Arbitration Rules 24 and 27' },
  { q: 'What happens if the other side does not respond?', a: 'In arbitration, the case can proceed without them once the Notice has been served or refused. Mediation and conciliation are voluntary, so those proceedings end, and a joint request from the parties can start them again.', r: 'Arbitration Rule 5.4, Conciliation Rule 5.2' },
  { q: 'Do I need a lawyer?', a: 'The rules do not require one. If you have a lawyer or another representative, they get access to your Case too. If your representative changes, tell the case team, the tribunal and the other side straight away.', r: 'Arbitration Rule 22' },
  { q: 'Can I choose the arbitrator?', a: 'Yes. The parties can propose names and have five days to agree. If they cannot agree, or prefer not to choose, the case team appoints an arbitrator from the Bharat Nyay Panel.', r: 'Arbitration Rules 7 and 8' },
  { q: 'Will my case stay private?', a: 'The arbitration, its evidence and the Award are confidential, apart from limited exceptions such as a legal duty to disclose. What is said in conciliation cannot be used elsewhere without consent.', r: 'Arbitration Rules 19 and 24.8, Conciliation Rules 13 and 16' },
  { q: 'Can a hearing be recorded?', a: 'Only with permission from the other side and the tribunal. If someone objects, the tribunal decides.', r: 'Arbitration Rule 17.3' },
  { q: 'Does AI decide anything?', a: 'No. AI helps to organise data, sort documents and schedule hearings. It does not take part in decision-making, adjudication or determining the outcome.', r: 'Platform policy' },
  { q: 'What if we settle halfway through?', a: 'If the parties ask for it together and the tribunal agrees, the settlement can be recorded as an Award by consent.', r: 'Arbitration Rule 26' },
];
