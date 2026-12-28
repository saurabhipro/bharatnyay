import { SULHE } from "@/lib/site";

/** The name on screen. BharatNyay's portal never names Sulhe; Sulhe's own portal (NEXT_PUBLIC_SITE=sulh) never names BharatNyay. */
export const BRAND_LATIN = SULHE ? "Sulhe" : "BharatNyay";
export const BRAND = BRAND_LATIN;
export const BRAND_AR = SULHE ? "صُلح" : "BharatNyay";

/** Name of the platform when a super admin is not inside a tenant. */
export const PLATFORM_BRAND = BRAND_LATIN;

/** Names saved before the rebrand are upgraded to the platform name. */
export const LEGACY_BRANDS = ["SULH-me", "SULH", "صلح (Ṣulḥ)", "Ṣulḥ", "Sulh", "صلح"];
