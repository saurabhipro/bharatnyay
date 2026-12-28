/* GET /api/showcase returns this list: the gallery on the home page. id matches a hearing in client/src/content/hearings.ts. Copy from the BharatNyay Odoo home page; img is a file stem in client/public/img/room. */
export const showcase = [
  { id: 'case', tag: 'Workflow', title: 'Secure case management', line: 'Confidential case management, digital evidence submission, transparent workflows, and neutral adjudication in accordance with applicable laws.', img: 'x2' },
  { id: 'filing', tag: 'E-Filing', title: 'E-Filing & case vetting', line: 'Seamless electronic filing and preliminary scrutiny of cases, ensuring procedural compliance and efficient case administration.', img: 's1' },
  { id: 'notice', tag: 'Service', title: 'Notice & service', line: 'Notices sent by tracked email, messaging and post, with proof of delivery stored securely on the Portal.', img: 'y6' },
  { id: 'hearing', tag: 'Hearings', title: 'Virtual hearings', line: 'Video-enabled hearing rooms, secure party participation, real-time document sharing, and accessibility from any location.', img: 's4' },
  { id: 'evidence', tag: 'Evidence', title: 'Evidence & documents', line: 'Digital evidence submission with an immutable audit trail, shared in real time with everyone entitled to see it.', img: 'y2' },
  { id: 'neutral', tag: 'Adjudication', title: 'Neutral adjudication', line: 'Impartial proceedings conducted in accordance with applicable laws, with disclosure, challenge and equal treatment built in.', img: 'y1' },
  { id: 'ai', tag: 'Automation', title: 'AI-assisted support', line: 'Administrative assistance for data organization, document retrieval, workflow automation, and scheduling — not decision-making.', img: 'y7' },
  { id: 'settle', tag: 'Settlement', title: 'Conciliation room', line: 'Settlement-focused neutral assistance, with breakout rooms for private talks and full protection for what is said.', img: 'y4' },
  { id: 'track', tag: 'Visibility', title: 'Transparency & monitoring', line: 'Real-time status updates, procedural milestone visibility, case progress monitoring, and performance tracking.', img: 'y0' },
  { id: 'award', tag: 'Outcome', title: 'Award & outcome', line: 'A written, reasoned and signed Award, released on the Portal, with a clear window for corrections.', img: 'y3' },
];
