"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { deskRoleOf, keepSession, liveMe } from "@/lib/live-auth";
import { localePath, type Locale } from "@/lib/paths";
import { SESSION_KEY } from "@/lib/session";

/*
 * The workspace opens only with a real Sulhe session. The name and role shown come from the server, never from the browser.
 * In development there is no website server in front of Sulhe to forward /api/v1, so the check is skipped there.
 */
export function LiveSession() {
  const router = useRouter();
  const { locale } = useParams<{ locale: Locale }>();
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    let stop = false;
    void liveMe().then((me) => {
      if (stop) return;
      const role = me ? deskRoleOf(me.role) : null;
      if (me && role) {
        const before = sessionStorage.getItem(SESSION_KEY);
        keepSession(me, role);
        if (before !== sessionStorage.getItem(SESSION_KEY)) window.location.reload();
        return;
      }
      sessionStorage.removeItem(SESSION_KEY);
      router.replace(localePath(locale ?? "en", "/signin"));
    });
    return () => {
      stop = true;
    };
  }, [locale, router]);
  return null;
}
