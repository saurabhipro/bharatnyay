"use client";

import { useEffect, useState, type CSSProperties } from "react";
import {
  CircleCheck,
  Clock,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Mail,
  Pause,
  PenLine,
  Play,
  Receipt,
  Scale,
  Search,
  Send,
  Stamp,
  UserRound,
  Video,
} from "lucide-react";
import type { Dictionary } from "@/content/en";

const STEP_MS = 6000;
const ICONS = [FileText, Search, Send, FolderOpen, Video, Stamp];

type Roles = Dictionary["explainer"]["roles"];

function Person({ label, tone }: { label: string; tone: "you" | "other" | "neutral" }) {
  return (
    <span className="px-person" data-tone={tone}>
      <i>
        {tone === "neutral" ? <Scale size={18} /> : <UserRound size={18} />}
      </i>
      <b>{label}</b>
    </span>
  );
}

/* One small animated scene per step; keyed by step so its animation replays on entry */
function Scene({ step, roles }: { step: number; roles: Roles }) {
  switch (step) {
    case 0:
      return (
        <div className="px-scene px-form">
          <Person label={roles.you} tone="you" />
          <div className="px-sheet">
            <FileText size={18} />
            <span className="px-line" style={{ animationDelay: "0.3s" }} />
            <span className="px-line" style={{ animationDelay: "0.9s" }} />
            <span className="px-line px-short" style={{ animationDelay: "1.5s" }} />
            <span className="px-chip" style={{ animationDelay: "2.2s" }}>
              <Receipt size={13} /> invoice.pdf
            </span>
          </div>
        </div>
      );
    case 1:
      return (
        <div className="px-scene px-check">
          <div className="px-sheet">
            <span className="px-line px-done" />
            <span className="px-line px-done" />
            <span className="px-line px-done px-short" />
            <Search size={30} className="px-lens" />
          </div>
          <div className="px-ticks">
            {[0, 1, 2].map((i) => (
              <CircleCheck key={i} size={20} style={{ animationDelay: `${1 + i * 0.7}s` }} />
            ))}
          </div>
        </div>
      );
    case 2:
      return (
        <div className="px-scene px-invite">
          <Person label={roles.you} tone="you" />
          <div className="px-lane">
            <Mail size={26} className="px-letter" />
          </div>
          <Person label={roles.other} tone="other" />
        </div>
      );
    case 3:
      return (
        <div className="px-scene px-evidence">
          <Person label={roles.you} tone="you" />
          <div className="px-folder">
            <FileText size={18} className="px-drop px-from-start" style={{ animationDelay: "0.4s" }} />
            <ImageIcon size={18} className="px-drop px-from-end" style={{ animationDelay: "1.2s" }} />
            <Receipt size={18} className="px-drop px-from-start" style={{ animationDelay: "2s" }} />
            <FolderOpen size={44} />
          </div>
          <Person label={roles.other} tone="other" />
        </div>
      );
    case 4:
      return (
        <div className="px-scene px-meet">
          {(["you", "neutral", "other"] as const).map((tone, i) => (
            <div key={tone} className="px-tile" data-tone={tone} style={{ animationDelay: `${i * 1.3}s` }}>
              {tone === "neutral" ? <Scale size={22} /> : <UserRound size={22} />}
              <b>{roles[tone]}</b>
              <span className="px-wave">
                <i />
                <i />
                <i />
              </span>
            </div>
          ))}
        </div>
      );
    default:
      return (
        <div className="px-scene px-result">
          <div className="px-sheet px-award">
            <span className="px-line px-done" />
            <span className="px-line px-done" />
            <span className="px-line px-done px-short" />
            <svg viewBox="0 0 120 30" className="px-sign" aria-hidden>
              <path d="M4 22 C 18 4, 26 30, 38 14 S 58 6, 64 20 S 86 26, 96 10 L 116 14" />
            </svg>
            <PenLine size={16} className="px-pen" />
            <span className="px-stamp">
              <Stamp size={22} />
            </span>
          </div>
        </div>
      );
  }
}

export function ProcessExplainer({ copy }: { copy: Dictionary["explainer"] }) {
  const total = copy.steps.length;
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [hover, setHover] = useState(false);
  const running = playing && !hover;

  useEffect(() => {
    if (!running || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setTimeout(() => setStep((s) => (s + 1) % total), STEP_MS);
    return () => window.clearTimeout(id);
  }, [running, step, total]);

  const current = copy.steps[step];

  return (
    <div
      className="px"
      data-running={running}
      style={{ "--px-ms": `${STEP_MS}ms` } as CSSProperties}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <ol className="px-track" role="tablist" aria-label={copy.title}>
        {copy.steps.map((item, i) => {
          const Icon = ICONS[i];
          return (
            <li key={item.title} data-state={i < step ? "done" : i === step ? "now" : "next"}>
              <button
                type="button"
                role="tab"
                aria-selected={i === step}
                aria-label={`${copy.stepOf} ${i + 1}: ${item.title}`}
                onClick={() => setStep(i)}
              >
                <Icon size={18} />
              </button>
              {i < total - 1 ? (
                <span className="px-rail">
                  <span key={i === step ? `run-${step}` : "idle"} />
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>

      <div className="px-body">
        <div className="px-stage" key={step}>
          <Scene step={step} roles={copy.roles} />
        </div>
        <div className="px-copy" key={`copy-${step}`} aria-live="polite">
          <p className="px-count">
            {copy.stepOf} {step + 1} / {total}
          </p>
          <h3 className="font-display text-2xl leading-snug text-heading sm:text-3xl">{current.title}</h3>
          <p className="mt-3 text-lg leading-relaxed text-muted">{current.text}</p>
          <p className="px-time">
            <Clock size={15} /> {current.time}
          </p>
          <button type="button" className="px-toggle" onClick={() => setPlaying((p) => !p)}>
            {playing ? <Pause size={14} /> : <Play size={14} />}
            {playing ? copy.pause : copy.play}
          </button>
        </div>
      </div>
    </div>
  );
}
