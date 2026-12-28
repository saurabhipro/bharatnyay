import { SULHE } from "@/lib/site";
import { seedWebsite, settleWebsite, type PlatformWebsite } from "@/data/cms";
import type { DatasetKey } from "@/data/registry";
import type { CurrencyCode } from "@/lib/currency";
import type { Locale } from "@/lib/paths";
import { DEFAULT_FONTS, type FontChoice, type ThemeKey } from "@/lib/themes";

/** Copy the public website reads. Each platform has its own. */
export type PlatformSite = {
  tagline: string;
  taglineAr: string;
  heroTitle: string;
  heroTitleAr: string;
  heroBody: string;
  heroBodyAr: string;
  introTitle: string;
  introTitleAr: string;
  about: string;
  aboutAr: string;
};

/** A product you launch: BharatNyay in India, Sulh in the UAE. Banks are tenants of one platform. */
export type Platform = {
  id: string;
  name: string;
  nameAr: string;
  region: "in" | "uae";
  theme: ThemeKey;
  logo: string | null;
  fonts: FontChoice;
  currency: CurrencyCode;
  dataset: DatasetKey;
  locale: Locale;
  site: PlatformSite;
  /** Public pages, menu and website theme. */
  website: PlatformWebsite;
  /** The one site visitors get from the front door. The other stays on its own URL for preview. */
  live: boolean;
};

export const PLATFORM_IDS = ["bharatnyay", "sulh"] as const;

export const SEED_PLATFORMS: Platform[] = [
  {
    id: "bharatnyay",
    name: "BharatNyay",
    nameAr: "بهارات نياي",
    region: "in",
    theme: "emerald",
    logo: null,
    fonts: DEFAULT_FONTS,
    currency: "INR",
    dataset: "in",
    locale: "en",
    site: {
      tagline: "Online dispute resolution",
      taglineAr: "تسوية المنازعات عبر الإنترنت",
      heroTitle: "India’s platform for settling disputes online",
      heroTitleAr: "منصة الهند لتسوية النزاعات عبر الإنترنت",
      heroBody: "The channel for how people live, work, borrow and trade in India. Lenders such as HDB and IDFC sit on this platform as tenants.",
      heroBodyAr: "القناة التي تُسوّى عليها معاملات العيش والعمل والاقتراض والتجارة في الهند. جهات مثل HDB وIDFC مستأجرون على هذه المنصة.",
      introTitle: "One platform for India, and a separate desk for every lender",
      introTitleAr: "منصة واحدة للهند، ومكتب مستقل لكل ممول",
      about: "BharatNyay is the online dispute resolution platform for India. The name, logo and colours on this website belong to the platform. Each lender is a tenant, with its own users, workflow and white-label name inside the workspace.",
      aboutAr: "بهارات نياي هي منصة تسوية المنازعات عبر الإنترنت في الهند. اسم هذا الموقع وشعاره وألوانه للمنصة. كل ممول جهة مستقلة، لها مستخدموها ومسار عملها واسمها التجاري داخل مساحة العمل.",
    },
    website: seedWebsite("bharatnyay"),
    live: !SULHE,
  },
  {
    id: "sulh",
    name: SULHE ? "Sulhe" : "Ṣulḥ",
    nameAr: SULHE ? "صُلح" : "صلح",
    region: "uae",
    theme: SULHE ? "emerald" : "navy",
    logo: null,
    fonts: DEFAULT_FONTS,
    currency: "AED",
    dataset: "uae",
    locale: "en",
    site: {
      tagline: "Online dispute resolution",
      taglineAr: "تسوية النزاعات عبر الإنترنت",
      heroTitle: "The Emirates’ platform for settling disputes online",
      heroTitleAr: "منصة الإمارات لتسوية النزاعات عبر الإنترنت",
      heroBody: "The unified channel to resolve how you live, work, trade and invest in the UAE.",
      heroBodyAr: "قناة موحّدة لتسوية ما يخصّ عيشكم وعملكم وتجارتكم واستثماركم في الدولة.",
      introTitle: "A clear path for disputes that should not wait on a courtroom",
      introTitleAr: "مسار واضح لنزاع لا ينبغي أن ينتظر دور المحكمة",
      about: "Ṣulḥ is a private online dispute resolution platform for the United Arab Emirates. The case file follows a governed path: open the matter, check the papers, meet online, exchange evidence, and leave with a settlement or an award. The pathways are negotiation, mediation, conciliation, and arbitration.",
      aboutAr: "صُلح منصة خاصة لتسوية النزاعات عبر الإنترنت في دولة الإمارات. يسير الملف على مسار محكوم: فتح النزاع، فحص الأوراق، الاجتماع عن بعد، تبادل البيّنة، ثم الخروج بتسوية أو بحكم تحكيم. المسارات هي التفاوض والوساطة والتوفيق والتحكيم.",
    },
    website: seedWebsite("sulh"),
    live: SULHE,
  },
];

export function settlePlatforms(saved?: Platform[]): Platform[] {
  const known = new Map((saved ?? []).filter((item) => item && item.id).map((item) => [item.id, item]));
  const seeded = SEED_PLATFORMS.map((seed) => {
    const current = known.get(seed.id);
    if (!current) return seed;
    return {
      ...seed,
      ...current,
      name: current.name?.trim() || seed.name,
      nameAr: current.nameAr?.trim() || seed.nameAr,
      region: current.region || seed.region,
      theme: current.theme || seed.theme,
      currency: current.currency || seed.currency,
      dataset: current.dataset || seed.dataset,
      locale: current.locale || seed.locale,
      fonts: { ...seed.fonts, ...current.fonts },
      site: { ...seed.site, ...current.site },
      website: settleWebsite(seed.website, current.website),
      live: typeof current.live === "boolean" ? current.live : seed.live,
    };
  });
  const extra = (saved ?? []).filter((item) => item?.id && !SEED_PLATFORMS.some((seed) => seed.id === item.id));
  let platforms = [...seeded, ...extra.map((item) => ({ ...item, website: settleWebsite(seedWebsite(item.id), item.website), live: Boolean(item.live) }))];
  const live = platforms.filter((item) => item.live);
  if (live.length !== 1) platforms = platforms.map((item) => ({ ...item, live: item.id === "bharatnyay" }));
  return platforms;
}

export function siteText(site: PlatformSite, locale: Locale, key: "tagline" | "heroTitle" | "heroBody" | "introTitle" | "about") {
  if (locale === "ar") {
    const value = site[`${key}Ar`];
    if (value.trim()) return value;
  }
  return site[key];
}
