"use client";

import { useState } from "react";
import type { Dictionary } from "@/content/en";

export function Assist({ t }: { t: Dictionary }) {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState(0);

  return (
    <div className="fixed bottom-5 end-5 z-30">
      {open ? (
        <div className="mb-3 w-[min(22rem,calc(100vw-2.5rem))] rounded-3xl border border-line bg-card p-5 shadow-xl">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="font-display text-xl text-heading">{t.assist.title}</p>
              <p className="mt-1 text-sm text-muted">{t.assist.lede}</p>
            </div>
            <button type="button" className="text-sm text-bronze" onClick={() => setOpen(false)}>
              {t.assist.close}
            </button>
          </div>
          <div className="mt-4 space-y-2">
            {t.assist.questions.map((item, index) => (
              <button
                key={item.q}
                type="button"
                onClick={() => setCurrent(index)}
                className={`block w-full rounded-2xl px-3 py-2 text-start text-sm ${
                  current === index ? "bg-parchment text-heading" : "text-ink hover:bg-parchment/70"
                }`}
              >
                {item.q}
              </button>
            ))}
          </div>
          <p className="mt-4 text-sm leading-relaxed text-muted">{t.assist.questions[current].a}</p>
        </div>
      ) : null}
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="ms-auto flex h-16 w-16 items-center justify-center rounded-full border border-bronze/30 bg-card text-center text-xs font-semibold leading-tight text-bronze shadow-md"
        aria-expanded={open}
      >
        {t.assist.label}
      </button>
    </div>
  );
}
