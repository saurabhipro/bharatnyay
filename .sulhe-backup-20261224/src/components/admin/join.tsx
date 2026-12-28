"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AppWindow, Columns3, PictureInPicture2, Video } from "lucide-react";
import { localePath, type Locale } from "@/lib/paths";

function tx(locale: Locale, en: string, ar: string) {
  return locale === "ar" ? ar : en;
}

function openHearing(href: string, mode: "popup" | "window") {
  if (mode === "popup") {
    const width = 1280;
    const height = 820;
    const left = window.screenX + Math.max(0, (window.outerWidth - width) / 2);
    const top = window.screenY + Math.max(0, (window.outerHeight - height) / 2);
    const popup = window.open(href, "sulh-hearing", `popup=yes,width=${width},height=${height},left=${left},top=${top}`);
    popup?.focus();
    return;
  }
  window.open(href, "_blank", "noopener,noreferrer");
}

/** Join choices: the three-part room, a popup, or a new window. */
export function JoinMenu({ locale, caseId, code, quiet }: { locale: Locale; caseId: string; code: string; quiet?: boolean }) {
  const [open, setOpen] = useState(false);
  const [box, setBox] = useState<{ top: number; left: number } | null>(null);
  const root = useRef<HTMLSpanElement>(null);
  const href = localePath(locale, `/workspace/hearings/${caseId}/${code}`);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <span className={`jn${quiet ? " jn-quiet" : ""}`} ref={root}>
      <button
        type="button"
        className={quiet ? "ct-join" : "dk-btn solid"}
        aria-label={quiet ? tx(locale, "Join hearing", "الانضمام إلى الجلسة") : tx(locale, "Join", "انضمام")}
        aria-expanded={open}
        onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          const rtl = document.documentElement.dir === "rtl";
          setBox({ top: rect.bottom + 6, left: rtl ? rect.left : Math.max(8, rect.right - 240) });
          setOpen((value) => !value);
        }}
      >
        <Video size={quiet ? 14 : 13} />
        {quiet ? tx(locale, "Join hearing", "الانضمام إلى الجلسة") : <span>{tx(locale, "Join", "انضمام")}</span>}
      </button>
      {open && box ? (
        <span className="jn-menu" role="menu" style={{ top: box.top, left: box.left }} onMouseDown={(event) => event.stopPropagation()}>
          <Link href={href} role="menuitem" onClick={() => setOpen(false)}>
            <Columns3 size={14} />
            <span>
              <b>{tx(locale, "Split view", "عرض مقسّم")}</b>
              <small>{tx(locale, "Meeting, transcript, and the case", "الجلسة والمحضر والقضية")}</small>
            </span>
          </Link>
          <button type="button" role="menuitem" onClick={() => { openHearing(href, "popup"); setOpen(false); }}>
            <PictureInPicture2 size={14} />
            <span>
              <b>{tx(locale, "Popup", "نافذة منبثقة")}</b>
              <small>{tx(locale, "A smaller window over this page", "نافذة أصغر فوق هذه الصفحة")}</small>
            </span>
          </button>
          <button type="button" role="menuitem" onClick={() => { openHearing(href, "window"); setOpen(false); }}>
            <AppWindow size={14} />
            <span>
              <b>{tx(locale, "New window", "نافذة جديدة")}</b>
              <small>{tx(locale, "Open the hearing on its own", "فتح الجلسة في نافذة مستقلة")}</small>
            </span>
          </button>
        </span>
      ) : null}
    </span>
  );
}
