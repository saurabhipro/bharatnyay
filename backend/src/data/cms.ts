import { at } from "@/lib/site";
export const SITE_BANNERS = [
  { src: "/skyline.jpg", en: "Dubai skyline", ar: "أفق دبي" },
  { src: "/palm.jpg", en: "The Palm", ar: "النخلة" },
  { src: "/wheel-base.jpg", en: "Ain Dubai", ar: "عين دبي" },
  { src: at("/desk/purple_pattern.jpg"), en: "Indigo cloth", ar: "قماش نيلي" },
  { src: at("/desk/green_pattern.jpg"), en: "Emerald cloth", ar: "قماش زمردي" },
  { src: at("/desk/blue_pattern.jpg"), en: "Blue cloth", ar: "قماش أزرق" },
  { src: at("/desk/orange_pattern.jpg"), en: "Desert cloth", ar: "قماش صحراوي" },
  { src: at("/desk/pink_pattern.jpg"), en: "Crimson cloth", ar: "قماش قرمزي" },
] as const;

export const SITE_THEMES = [
  { id: "indigo", en: "Indigo", ar: "نيلي", bg: "#f5f3ff", heading: "#312e81", accent: "#4f46e5", ink: "#1e1b4b", muted: "#5b567a", line: "#ddd6fe", soft: "#ece9ff", banner: at("/desk/purple_pattern.jpg") },
  { id: "emerald", en: "Emerald", ar: "زمردي", bg: "#f3faf6", heading: "#065f46", accent: "#0f766e", ink: "#14241c", muted: "#4d665c", line: "#cce8dc", soft: "#e5f6ee", banner: at("/desk/green_pattern.jpg") },
  { id: "navy", en: "Navy", ar: "كحلي", bg: "#f4f7fb", heading: "#16324f", accent: "#1d4e89", ink: "#15202b", muted: "#5c6b7a", line: "#d5e0ea", soft: "#e7eef5", banner: "/skyline.jpg" },
  { id: "desert", en: "Desert", ar: "صحراوي", bg: "#fbf7f0", heading: "#7c4a1e", accent: "#a16207", ink: "#2a2118", muted: "#6e6256", line: "#eadfce", soft: "#f6efe3", banner: "/palm.jpg" },
  { id: "crimson", en: "Crimson", ar: "قرمزي", bg: "#fdf5f6", heading: "#881337", accent: "#be123c", ink: "#2a1518", muted: "#6e5558", line: "#f3d0d7", soft: "#fbecef", banner: "/wheel-base.jpg" },
] as const;

export type SiteThemeId = (typeof SITE_THEMES)[number]["id"];

export type CmsFeature = { title: string; titleAr: string; text: string; textAr: string };

export type CmsBlock =
  | { id: string; type: "hero"; kicker: string; kickerAr: string; title: string; titleAr: string; body: string; bodyAr: string; button: string; buttonAr: string; href: string; image?: string }
  | { id: string; type: "banner"; image: string; caption: string; captionAr: string }
  | { id: string; type: "split"; title: string; titleAr: string; body: string; bodyAr: string; image: string }
  | { id: string; type: "text"; title: string; titleAr: string; body: string; bodyAr: string }
  | { id: string; type: "features"; title: string; titleAr: string; items: CmsFeature[] }
  | { id: string; type: "stats"; items: CmsFeature[] }
  | { id: string; type: "steps"; title: string; titleAr: string; items: CmsFeature[] }
  | { id: string; type: "cta"; title: string; titleAr: string; body: string; bodyAr: string; button: string; buttonAr: string; href: string }
  | { id: string; type: "html"; html: string; htmlAr: string };

export type SiteImage = { id: string; name: string; src: string };

export type CmsPage = {
  id: string;
  slug: string;
  title: string;
  titleAr: string;
  published: boolean;
  blocks: CmsBlock[];
};

/** Pages, menu and the public colour theme. This is the website, separate from a tenant's desk. */
export type PlatformWebsite = {
  theme: SiteThemeId;
  tagline: string;
  taglineAr: string;
  pages: CmsPage[];
  /** Page ids, in menu order. */
  menu: string[];
  /** Pictures uploaded in the studio. Any page can use them. */
  images?: SiteImage[];
  /** Bumped when the starter pages are replaced. A lower saved copy takes the new pages once. */
  revision?: number;
};

export const SITE_IDS = ["bharatnyay", "sulh"] as const;
export type SiteId = (typeof SITE_IDS)[number];

export function isSiteId(value: string): value is SiteId {
  return (SITE_IDS as readonly string[]).includes(value);
}

export function siteTheme(id: string) {
  return SITE_THEMES.find((item) => item.id === id) ?? SITE_THEMES[0];
}

export function cmsId() {
  return Math.random().toString(36).slice(2, 9);
}

export function writeLiveCookie(id: string) {
  document.cookie = `sulh-live=${id}; path=/; max-age=31536000; samesite=lax`;
}

const india: PlatformWebsite = {
  revision: 2,
  theme: "emerald",
  tagline: "Click Karo! Resolve Karo!",
  taglineAr: "انقر وحلّ النزاع",
  menu: ["home", "services", "how", "about", "contact"],
  pages: [
    {
      id: "home",
      slug: "",
      title: "Home",
      titleAr: "الرئيسية",
      published: true,
      blocks: [
        {
          id: "h1",
          type: "hero",
          kicker: "BharatNyay · India",
          kickerAr: "بهارات نياي · الهند",
          title: "Click Karo! Resolve Karo!",
          titleAr: "انقر وحلّ النزاع",
          body: "A digital platform for arbitration, mediation and conciliation, built for India’s lending ecosystem.<ul><li>Arbitration &amp; Conciliation Act 1996</li><li>Party autonomy, with a neutral</li><li>Signed-in workspace</li></ul>",
          bodyAr: "منصة رقمية للتحكيم والوساطة والتوفيق، لمنظومة الإقراض في الهند.<ul><li>قانون التحكيم والتوفيق لعام 1996</li><li>استقلال الأطراف مع محايد</li><li>مساحة عمل بعد تسجيل الدخول</li></ul>",
          button: "See how a case moves",
          buttonAr: "كيف تتحرك القضية",
          href: "how",
        },
        {
          id: "n1",
          type: "stats",
          items: [
            { title: "856+", titleAr: "+856", text: "Cases tracked", textAr: "قضايا متابَعة" },
            { title: "91%", titleAr: "91٪", text: "Resolution fidelity", textAr: "دقة التسوية" },
            { title: "14 days", titleAr: "14 يوماً", text: "SLA target", textAr: "هدف مدة المعالجة" },
            { title: "₹12.5 Cr+", titleAr: "+12.5 كرور ₹", text: "Portfolio value", textAr: "قيمة المحفظة" },
          ],
        },
        {
          id: "t1",
          type: "text",
          title: "India’s governed dispute resolution platform",
          titleAr: "منصة الهند لتسوية النزاعات بإطار واضح",
          body: "Structured arbitration, mediation and conciliation, with confidential case management, digital evidence, and a workflow the parties can see.<ul><li>Confidential files and access by role</li><li>Digital evidence and an audit trail</li><li>A neutral path aligned with the Arbitration Act 1996</li><li>Milestones and the SLA, visible as the file moves</li></ul>",
          bodyAr: "تحكيم ووساطة وتوفيق بإطار واضح، مع ملف سرّي وبيّنة رقمية ومسار يراه الطرفان.<ul><li>ملفات سرّية وصلاحية بحسب الدور</li><li>بيّنة رقمية وأثر للمراجعة</li><li>مسار محايد متوافق مع قانون التحكيم لعام 1996</li><li>مراحل ومدة مستهدفة تظهر مع تحرّك الملف</li></ul>",
        },
        {
          id: "f1",
          type: "features",
          title: "What the platform does",
          titleAr: "ماذا تفعل المنصة",
          items: [
            { title: "Secure case management", titleAr: "إدارة سرّية للملف", text: "Confidential files, digital evidence, a visible workflow, and a neutral outcome under the law that applies.", textAr: "ملفات سرّية وبيّنة رقمية ومسار ظاهر ونتيجة محايدة وفق القانون المنطبق." },
            { title: "E-filing and vetting", titleAr: "قيد إلكتروني وفحص", text: "File online. The registry checks the papers before the matter moves on.", textAr: "يُقدَّم الطلب عبر الشبكة، ويراجع القلم الأوراق قبل أن يتقدّم النزاع." },
            { title: "Virtual hearings", titleAr: "جلسات عن بعد", text: "A hearing room on video, documents in the same sitting, from any city.", textAr: "غرفة جلسة بالفيديو، والمستندات في الجلسة نفسها، من أي مدينة." },
            { title: "Help with the paperwork", titleAr: "عون في الأوراق", text: "Sorting, retrieval, reminders and scheduling. The neutral still decides.", textAr: "ترتيب واسترجاع وتذكير وجدولة. ويبقى القرار للمحايد." },
            { title: "A file you can follow", titleAr: "ملف يمكن متابعته", text: "Status, milestones and progress stay on the case, not in a side inbox.", textAr: "تبقى الحالة والمراحل والتقدّم على القضية، لا في بريد جانبي." },
            { title: "One thread", titleAr: "خيط واحد", text: "Notices, hearings and the outcome travel with the same matter.", textAr: "تسير الإخطارات والجلسات والنتيجة مع النزاع نفسه." },
          ],
        },
        {
          id: "p1",
          type: "steps",
          title: "From filing to the outcome",
          titleAr: "من القيد إلى النتيجة",
          items: [
            { title: "Case initiation", titleAr: "فتح القضية", text: "The matter is opened and registered.", textAr: "يُفتح النزاع ويُسجَّل." },
            { title: "Case vetting", titleAr: "فحص الملف", text: "A first look at the papers and the pathway.", textAr: "نظرة أولى على الأوراق وعلى المسار." },
            { title: "Hearings", titleAr: "الجلسات", text: "A date is fixed and the parties are called.", textAr: "يُحدَّد موعد ويُدعى الطرفان." },
            { title: "Evidence", titleAr: "البيّنة", text: "Documents and proof are filed on the case.", textAr: "تُودع المستندات والبيّنة على القضية." },
            { title: "Conduct", titleAr: "سير الجلسة", text: "The hearing is held in the online room.", textAr: "تُعقد الجلسة في الغرفة الإلكترونية." },
            { title: "Outcome", titleAr: "النتيجة", text: "A settlement or an award is issued on the file.", textAr: "تصدُر تسوية أو حكم على الملف." },
          ],
        },
        {
          id: "r1",
          type: "features",
          title: "Who sits on the platform",
          titleAr: "من يعمل على المنصة",
          items: [
            { title: "Borrowers", titleAr: "المقترضون", text: "EMI disputes, recovery complaints, and a mediated path before a matter hardens.", textAr: "نزاعات القسط وشكاوى الاسترداد، ومسار وساطة قبل أن يتصلّب النزاع." },
            { title: "Lenders and NBFCs", titleAr: "الممولون", text: "A repeatable docket that follows the fair-practice timelines.", textAr: "سجل متكرر يتبع مواعيد الممارسات العادلة." },
            { title: "Neutrals", titleAr: "المحايدون", text: "A remote file, a declaration of neutrality, and a clear fee.", textAr: "ملف عن بعد، وإفصاح عن الحياد، وأتعاب واضحة." },
            { title: "Audit", titleAr: "المراجعة", text: "A record of the grievance, the time taken, and who did what.", textAr: "سجل للشكوى وللوقت ولمن فعل ماذا." },
          ],
        },
        {
          id: "c1",
          type: "cta",
          title: "Put a portfolio on BharatNyay",
          titleAr: "ضع محفظة على بهارات نياي",
          body: "Write to support@bharatnyay.in. Vighnaharta Lawtech Solutions Private Limited, 402, Tower 1, Unitech Cascade, Sector PI-2, Noida, Gautam Buddha Nagar, Uttar Pradesh 201301.",
          bodyAr: "راسل support@bharatnyay.in. فيغناهرتا لوتيك سوليوشنز برايفيت ليمتد، 402، البرج 1، يونيتك كاسكيد، القطاع PI-2، نويدا، أتر برديش 201301.",
          button: "Sign in to the workspace",
          buttonAr: "الدخول إلى مساحة العمل",
          href: "/en/signin",
        },
      ],
    },
    {
      id: "services",
      slug: "services",
      title: "Services",
      titleAr: "الخدمات",
      published: true,
      blocks: [
        {
          id: "s0",
          type: "hero",
          kicker: "Services",
          kickerAr: "الخدمات",
          title: "Arbitration, mediation and conciliation",
          titleAr: "تحكيم ووساطة وتوفيق",
          body: "Three pathways on one platform. The contract decides which one a file may take.",
          bodyAr: "ثلاثة مسارات على منصة واحدة. والعقد هو الذي يقرّر ما يجوز للملف.",
          button: "How a file moves",
          buttonAr: "كيف يتحرك الملف",
          href: "how",
        },
        {
          id: "s2",
          type: "features",
          title: "The three pathways",
          titleAr: "المسارات الثلاثة",
          items: [
            { title: "Mediation", titleAr: "الوساطة", text: "A neutral helps the parties look for a settlement they can both sign.", textAr: "يساعد محايد الطرفين على تسوية يوقّعها كلاهما." },
            { title: "Conciliation", titleAr: "التوفيق", text: "A structured proposal, still in the parties’ hands until they accept it.", textAr: "اقتراح منظّم، ويبقى بيد الطرفين إلى أن يقبلاه." },
            { title: "Arbitration", titleAr: "التحكيم", text: "A tribunal decides when the agreement says so, under the Arbitration and Conciliation Act 1996.", textAr: "تفصل هيئة عندما ينص الاتفاق على ذلك، وفق قانون التحكيم والتوفيق لعام 1996." },
          ],
        },
      ],
    },
    {
      id: "how",
      slug: "how-it-works",
      title: "How it works",
      titleAr: "آلية العمل",
      published: true,
      blocks: [
        {
          id: "w0",
          type: "hero",
          kicker: "The path",
          kickerAr: "المسار",
          title: "E-filing through to the outcome",
          titleAr: "من القيد الإلكتروني إلى النتيجة",
          body: "Six visible steps. The same spine for every matter on BharatNyay.",
          bodyAr: "ست خطوات ظاهرة. النسق نفسه لكل نزاع على بهارات نياي.",
          button: "",
          buttonAr: "",
          href: "",
        },
        {
          id: "w1",
          type: "steps",
          title: "Six steps, one file",
          titleAr: "ست خطوات، وملف واحد",
          items: [
            { title: "Case initiation", titleAr: "فتح القضية", text: "Case initiation and registration.", textAr: "فتح القضية وتسجيلها." },
            { title: "Case vetting", titleAr: "فحص الملف", text: "Preliminary review and case vetting.", textAr: "مراجعة أولية وفحص للملف." },
            { title: "Hearings", titleAr: "الجلسات", text: "Scheduling of hearings.", textAr: "تحديد مواعيد الجلسات." },
            { title: "Evidence", titleAr: "البيّنة", text: "Submission of evidence and documents.", textAr: "إيداع البيّنة والمستندات." },
            { title: "Conduct", titleAr: "سير الجلسة", text: "Conduct of the hearing.", textAr: "عقد الجلسة." },
            { title: "Outcome", titleAr: "النتيجة", text: "Resolution and issuance of the outcome.", textAr: "التسوية وإصدار النتيجة." },
          ],
        },
      ],
    },
    {
      id: "about",
      slug: "about",
      title: "About",
      titleAr: "عن المنصة",
      published: true,
      blocks: [
        {
          id: "a0",
          type: "hero",
          kicker: "About",
          kickerAr: "عن المنصة",
          title: "Built for India’s lending disputes",
          titleAr: "بُنيت لنزاعات الإقراض في الهند",
          body: "BharatNyay is the platform. Lenders such as HDB and IDFC are tenants inside it, each with their own desk.",
          bodyAr: "بهارات نياي هي المنصة. والممولون مثل HDB وIDFC جهات داخلها، ولكل منها مكتبها.",
          button: "Contact",
          buttonAr: "اتصل بنا",
          href: "contact",
        },
        {
          id: "a1",
          type: "text",
          title: "Vighnaharta Lawtech Solutions Private Limited",
          titleAr: "فيغناهرتا لوتيك سوليوشنز برايفيت ليمتد",
          body: "Registered office: 402, Tower 1, Unitech Cascade, Sector PI-2, Noida, Gautam Buddha Nagar, Uttar Pradesh 201301. Helpline 1800-XXX-XXXX. support@bharatnyay.in.",
          bodyAr: "المكتب المسجّل: 402، البرج 1، يونيتك كاسكيد، القطاع PI-2، نويدا، غوتام بوذا نغر، أتر برديش 201301. الخط 1800-XXX-XXXX. support@bharatnyay.in.",
        },
        {
          id: "a2",
          type: "features",
          title: "A governed room",
          titleAr: "غرفة بإطار واضح",
          items: [
            { title: "Borrowers", titleAr: "المقترضون", text: "A mediated channel for EMI and recovery disputes before escalation.", textAr: "قناة وساطة لنزاعات القسط والاسترداد قبل التصعيد." },
            { title: "Lenders", titleAr: "الممولون", text: "Repeatable files that respect fair-practice timelines.", textAr: "ملفات متكررة تحترم مواعيد الممارسات العادلة." },
            { title: "Neutrals", titleAr: "المحايدون", text: "Disclosure, neutrality, and a transparent fee.", textAr: "إفصاح وحياد وأتعاب ظاهرة." },
          ],
        },
      ],
    },
    {
      id: "contact",
      slug: "contact",
      title: "Contact",
      titleAr: "اتصل بنا",
      published: true,
      blocks: [
        {
          id: "c0",
          type: "hero",
          kicker: "Contact",
          kickerAr: "اتصل بنا",
          title: "Write to BharatNyay",
          titleAr: "راسل بهارات نياي",
          body: "support@bharatnyay.in · Helpline 1800-XXX-XXXX",
          bodyAr: "support@bharatnyay.in · الخط 1800-XXX-XXXX",
          button: "Sign in to the workspace",
          buttonAr: "الدخول إلى مساحة العمل",
          href: "/en/signin",
        },
        {
          id: "c2",
          type: "features",
          title: "The office",
          titleAr: "المكتب",
          items: [
            { title: "Email", titleAr: "البريد", text: "support@bharatnyay.in", textAr: "support@bharatnyay.in" },
            { title: "Helpline", titleAr: "الخط", text: "1800-XXX-XXXX", textAr: "1800-XXX-XXXX" },
            { title: "Registered office", titleAr: "المكتب المسجّل", text: "402, Tower 1, Unitech Cascade, Sector PI-2, Noida, Gautam Buddha Nagar, Uttar Pradesh 201301.", textAr: "402، البرج 1، يونيتك كاسكيد، القطاع PI-2، نويدا، أتر برديش 201301." },
            { title: "Company", titleAr: "الشركة", text: "Vighnaharta Lawtech Solutions Private Limited.", textAr: "فيغناهرتا لوتيك سوليوشنز برايفيت ليمتد." },
          ],
        },
      ],
    },
  ],
};

const emirates: PlatformWebsite = {
  theme: "navy",
  tagline: "Online dispute resolution",
  taglineAr: "تسوية النزاعات عبر الإنترنت",
  menu: ["home", "services", "how", "about", "contact"],
  pages: [
    {
      id: "home",
      slug: "",
      title: "Home",
      titleAr: "الرئيسية",
      published: true,
      blocks: [
        { id: "h1", type: "hero", image: "/skyline.jpg", kicker: "Sulh, in both languages", kickerAr: "صلح باللغتين", title: "Mediation and conciliation, in Arabic and English", titleAr: "وساطة وتوفيق، بالعربية والإنجليزية", body: "A private room for parties to settle with a neutral, and a record of what was agreed.", bodyAr: "غرفة خاصة ليصل الطرفان مع محايد، مع سجل لما تم الاتفاق عليه.", button: "See pathways", buttonAr: "عرض المسارات", href: "services" },
        { id: "b1", type: "split", image: "/palm.jpg", title: "A private case file", titleAr: "ملف خاص", body: "Ṣulḥ is not the government, not u.ae, and not a court. The skyline is the banner. The file stays with the parties.", bodyAr: "صُلح ليست الحكومة، ولا u.ae، ولا محكمة. الأفق هو اللافتة. ويبقى الملف عند الطرفين." },
        { id: "f1", type: "features", title: "A private case file", titleAr: "ملف خاص", items: [
          { title: "English and Arabic", titleAr: "الإنجليزية والعربية", text: "The file can run in either language.", textAr: "يمكن أن يسير الملف بأي من اللغتين." },
          { title: "A neutral", titleAr: "محايد", text: "Mediators help. Arbitrators decide only when the agreement says so.", textAr: "الوسيط يساعد. ولا يفصل المحكّم إلا إذا نص الاتفاق على ذلك." },
          { title: "Seven emirates", titleAr: "سبع إمارات", text: "Parties can sit from any emirate.", textAr: "يمكن للطرفين الحضور من أي إمارة." },
        ] },
      ],
    },
    {
      id: "services",
      slug: "services",
      title: "Services",
      titleAr: "الخدمات",
      published: true,
      blocks: [
        { id: "s1", type: "text", title: "Sulh, in both languages", titleAr: "صلح باللغتين", body: "Negotiation, mediation, conciliation and arbitration, written for a private UAE file.", bodyAr: "تفاوض ووساطة وتوفيق وتحكيم، لملف خاص في الدولة." },
      ],
    },
    {
      id: "how",
      slug: "how-it-works",
      title: "How it works",
      titleAr: "آلية العمل",
      published: true,
      blocks: [
        { id: "w1", type: "text", title: "Six stages, one file", titleAr: "ست مراحل، وملف واحد", body: "File, vet, meet, prove, hear, and close. The same spine for every matter on Ṣulḥ.", bodyAr: "قيد، فحص، اجتماع، بيّنة، جلسة، ثم إقفال. النسق نفسه لكل نزاع على صُلح." },
      ],
    },
    {
      id: "about",
      slug: "about",
      title: "About",
      titleAr: "عن المنصة",
      published: true,
      blocks: [
        { id: "a1", type: "text", title: "Ṣulḥ is the UAE platform", titleAr: "صُلح منصة الإمارات", body: "Ṣulḥ is an independent private platform. It is not the UAE Government, not u.ae, not UAE PASS, and not a court.", bodyAr: "صُلح منصة خاصة مستقلة. ليست حكومة دولة الإمارات، ولا u.ae، ولا UAE PASS، ولا محكمة." },
      ],
    },
    {
      id: "contact",
      slug: "contact",
      title: "Contact",
      titleAr: "اتصل بنا",
      published: true,
      blocks: [
        { id: "c1", type: "cta", title: "Write to the registry", titleAr: "راسل القلم", body: "Filing on this site shows the path. It does not commence proceedings.", bodyAr: "القيد على هذا الموقع يعرض المسار. وهو لا يبدأ إجراءات.", button: "Sign in to the workspace", buttonAr: "الدخول إلى مساحة العمل", href: "/en/signin" },
      ],
    },
  ],
};

export function seedWebsite(id: string): PlatformWebsite {
  return id === "sulh" ? structuredClone(emirates) : structuredClone(india);
}

function fillBlock(seed: CmsBlock | undefined, current: CmsBlock): CmsBlock {
  if (!seed || seed.type !== current.type) return current;
  const next = { ...current } as CmsBlock;
  (Object.keys(seed) as (keyof CmsBlock)[]).forEach((key) => {
    if (next[key] === undefined) (next as Record<string, unknown>)[key] = seed[key];
  });
  if (next.type === "features" && seed.type === "features") {
    next.items = next.items.map((item, index) => {
      const sample = seed.items[index];
      if (!sample) return item;
      return {
        title: item.title ?? sample.title,
        titleAr: item.titleAr ?? sample.titleAr,
        text: item.text ?? sample.text,
        textAr: item.textAr ?? sample.textAr,
      };
    });
  }
  return next;
}

export function settleWebsite(seed: PlatformWebsite, current?: PlatformWebsite): PlatformWebsite {
  if (!current?.pages?.length) return seed;
  const revision = seed.revision ?? 0;
  if (revision > (current.revision ?? 0)) {
    const known = new Set(seed.pages.map((page) => page.id));
    const extras = current.pages.filter((page) => !known.has(page.id));
    const theme = SITE_THEMES.some((item) => item.id === current.theme) ? current.theme : seed.theme;
    return {
      ...seed,
      theme,
      pages: [...seed.pages, ...extras],
      menu: [...seed.menu, ...extras.map((page) => page.id).filter((id) => current.menu.includes(id))],
      images: current.images ?? [],
      revision,
    };
  }
  const theme = SITE_THEMES.some((item) => item.id === current.theme) ? current.theme : seed.theme;
  const seeds = new Map(seed.pages.map((page) => [page.id, page]));
  return {
    revision: current.revision ?? seed.revision,
    theme,
    tagline: current.tagline?.trim() || seed.tagline,
    taglineAr: current.taglineAr?.trim() || seed.taglineAr,
    pages: current.pages.map((page) => {
      const sample = seeds.get(page.id);
      return {
        ...page,
        titleAr: page.titleAr ?? sample?.titleAr ?? "",
        blocks: page.blocks.map((block) => fillBlock(sample?.blocks.find((item) => item.id === block.id), block)),
      };
    }),
    menu: current.menu?.length ? current.menu : seed.menu,
    images: current.images ?? [],
  };
}

export function blankBlock(type: CmsBlock["type"]): CmsBlock {
  const id = cmsId();
  if (type === "hero") return { id, type, kicker: "", kickerAr: "", title: "New section", titleAr: "قسم جديد", body: "", bodyAr: "", button: "Learn more", buttonAr: "اعرف المزيد", href: "", image: "" };
  if (type === "banner") return { id, type, image: "/skyline.jpg", caption: "A wide banner", captionAr: "لافتة عريضة" };
  if (type === "split") return { id, type, title: "Image and text", titleAr: "صورة ونص", body: "", bodyAr: "", image: "/palm.jpg" };
  if (type === "features") return { id, type, title: "Highlights", titleAr: "عناوين", items: [{ title: "First", titleAr: "الأول", text: "", textAr: "" }, { title: "Second", titleAr: "الثاني", text: "", textAr: "" }] };
  if (type === "stats") return { id, type, items: [{ title: "100+", titleAr: "+100", text: "A measure", textAr: "مقياس" }, { title: "24", titleAr: "24", text: "Another", textAr: "آخر" }] };
  if (type === "steps") return { id, type, title: "How it moves", titleAr: "كيف يتحرك", items: [{ title: "First", titleAr: "الأول", text: "", textAr: "" }, { title: "Second", titleAr: "الثاني", text: "", textAr: "" }] };
  if (type === "cta") return { id, type, title: "Next step", titleAr: "الخطوة التالية", body: "", bodyAr: "", button: "Continue", buttonAr: "متابعة", href: "/en/signin" };
  if (type === "html") return { id, type, html: "<h2>A custom section</h2><p>Write this the way a visitor should read it.</p>", htmlAr: "<h2>قسم خاص</h2><p>اكتب هذا كما يقرأه الزائر.</p>" };
  return { id, type: "text", title: "New section", titleAr: "قسم جديد", body: "", bodyAr: "" };
}
