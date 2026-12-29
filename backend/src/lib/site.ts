/*
 * Which firm this build of the workspace is for. Both settings are read when the app is built:
 *   NEXT_PUBLIC_SITE       "sulh" for Sulhe in Dubai. Anything else is BharatNyay.
 *   NEXT_PUBLIC_BASE_PATH  "/sulh" while Sulhe lives under another address. Leave empty on a domain of its own.
 * With neither set the build is BharatNyay's, as before.
 */
export const SULHE = process.env.NEXT_PUBLIC_SITE === "sulh";
export const SITE_ID = SULHE ? "sulh" : "bharatnyay";
/** The public demo: one-click sign-in with the accounts that src/server/scripts/demo.ts makes. Never set it once real cases are in. */
export const DEMO = SULHE && process.env.NEXT_PUBLIC_DEMO_ACCOUNTS === "1";
/** The workspace on real data, not the sample desk. */
export const LIVE = process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_SULHE_DEMO !== "1";
/** BharatNyay handles loans for lenders. Sulhe is a law firm with clients. English and Arabic. */
type Pair = readonly [en: string, ar: string];
export const WORDS: Record<"client" | "ref" | "refShort" | "search" | "value" | "valueLong" | "parties", Pair> = SULHE
  ? { client: ["Client", "الموكل"], ref: ["Client reference", "مرجع الموكل"], refShort: ["Client ref.", "مرجع الموكل"], search: ["Search client reference", "بحث بمرجع الموكل"], value: ["Contract value", "قيمة العقد"], valueLong: ["Contract value", "قيمة العقد"], parties: ["Parties and contract", "الأطراف والعقد"] }
  : { client: ["Lender", "الممول"], ref: ["Loan number", "رقم التمويل"], refShort: ["Facility no.", "رقم التسهيل"], search: ["Search loan number", "بحث برقم التمويل"], value: ["Financed", "المموَّل"], valueLong: ["Financed amount", "المبلغ المموَّل"], parties: ["Parties and facility", "الأطراف والتسهيل"] };
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
/** next/link and the router add the base path themselves. Use this for fetch, plain links, files and window.location. */
export const at = (path: string) => `${BASE}${path}`;
