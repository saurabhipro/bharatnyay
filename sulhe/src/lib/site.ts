/*
 * Which firm this build of the workspace is for. Both settings are read when the app is built:
 *   NEXT_PUBLIC_SITE       "sulh" for Sulhe in Dubai. Anything else is BharatNyay.
 *   NEXT_PUBLIC_BASE_PATH  "/sulh" while Sulhe lives under another address. Leave empty on a domain of its own.
 * With neither set the build is BharatNyay's, as before.
 */
export const SULHE = process.env.NEXT_PUBLIC_SITE === "sulh";
export const SITE_ID = SULHE ? "sulh" : "bharatnyay";
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
/** next/link and the router add the base path themselves. Use this for fetch, plain links, files and window.location. */
export const at = (path: string) => `${BASE}${path}`;
