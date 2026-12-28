"use client";

import { useState } from "react";
import type { Dictionary } from "@/content/en";

const field =
  "mt-2 w-full rounded-xl border border-line bg-white px-4 py-3 text-ink outline-none focus:border-bronze";

export function FileWizard({ t }: { t: Dictionary }) {
  const copy = t.filePage;
  const emirates = [...t.emirates.list, t.emirates.outside];
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [reference, setReference] = useState("");
  const [draft, setDraft] = useState({
    capacity: 0,
    name: "",
    email: "",
    phone: "",
    emirate: emirates[0],
    sector: 0,
    otherParty: "",
    amount: "",
    summary: "",
    pathway: 0,
    language: 0,
    consent: false,
  });

  function update(partial: Partial<typeof draft>) {
    setDraft((current) => ({ ...current, ...partial }));
    setError("");
  }

  function validate() {
    if (step === 0) {
      if (draft.name.trim().length < 2) return copy.errors.name;
      if (!draft.email.includes("@") || !draft.email.includes(".")) return copy.errors.email;
    }
    if (step === 1) {
      if (draft.otherParty.trim().length < 2) return copy.errors.other;
      if (draft.summary.trim().length < 12) return copy.errors.summary;
    }
    if (step === 3 && !draft.consent) return copy.errors.consent;
    return "";
  }

  function next() {
    const message = validate();
    if (message) {
      setError(message);
      return;
    }
    setStep((current) => Math.min(current + 1, 3));
  }

  function submit() {
    const message = validate();
    if (message) {
      setError(message);
      return;
    }
    const year = new Date().getFullYear();
    const n = Math.floor(1000 + Math.random() * 9000);
    setReference(`SLH-${year}-${n}`);
  }

  if (reference) {
    return (
      <div className="rounded-3xl border border-line bg-card p-6 sm:p-10">
        <p className="text-sm text-bronze">{copy.referenceLabel}</p>
        <p className="font-display mt-2 text-4xl text-heading">{reference}</p>
        <h2 className="mt-6 text-2xl text-heading">{copy.successTitle}</h2>
        <p className="mt-3 max-w-xl leading-relaxed text-muted">{copy.successBody}</p>
        <button
          type="button"
          className="mt-8 font-semibold text-palm"
          onClick={() => {
            setReference("");
            setStep(0);
            setDraft((current) => ({ ...current, consent: false, summary: "" }));
          }}
        >
          {copy.another}
        </button>
      </div>
    );
  }

  return (
    <form
      className="rounded-3xl border border-line bg-card p-6 sm:p-10"
      onSubmit={(event) => {
        event.preventDefault();
        if (step < 3) next();
        else submit();
      }}
    >
      <ol className="flex flex-wrap gap-3">
        {copy.steps.map((label, index) => (
          <li
            key={label}
            className={`rounded-full px-3 py-1 text-sm ${
              index === step ? "bg-bronze text-white" : "bg-parchment text-bronze"
            }`}
            aria-current={index === step ? "step" : undefined}
          >
            {index + 1}. {label}
          </li>
        ))}
      </ol>

      {step === 0 ? (
        <div className="mt-8 grid gap-5 sm:grid-cols-2">
          <fieldset className="sm:col-span-2">
            <legend className="text-sm font-medium text-bronze">{copy.capacity}</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {copy.capacities.map((label, index) => (
                <Choice
                  key={label}
                  pressed={draft.capacity === index}
                  onClick={() => update({ capacity: index })}
                  label={label}
                />
              ))}
            </div>
          </fieldset>
          <Field label={copy.name} value={draft.name} onChange={(name) => update({ name })} />
          <Field label={copy.email} value={draft.email} onChange={(email) => update({ email })} type="email" />
          <Field
            label={`${copy.phone} (${copy.optional})`}
            value={draft.phone}
            onChange={(phone) => update({ phone })}
          />
          <label className="block text-sm text-bronze">
            {copy.emirate}
            <select
              className={field}
              value={draft.emirate}
              onChange={(event) => update({ emirate: event.target.value })}
            >
              {emirates.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
        </div>
      ) : null}

      {step === 1 ? (
        <div className="mt-8 grid gap-5">
          <label className="block text-sm text-bronze">
            {copy.sector}
            <select
              className={field}
              value={draft.sector}
              onChange={(event) => update({ sector: Number(event.target.value) })}
            >
              {copy.sectors.map((item, index) => (
                <option key={item} value={index}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <Field
            label={copy.otherParty}
            value={draft.otherParty}
            onChange={(otherParty) => update({ otherParty })}
          />
          <Field
            label={`${copy.amount} (${copy.optional})`}
            value={draft.amount}
            onChange={(amount) => update({ amount })}
          />
          <label className="block text-sm text-bronze">
            {copy.summary}
            <textarea
              className={`${field} min-h-32`}
              value={draft.summary}
              onChange={(event) => update({ summary: event.target.value })}
            />
            <span className="mt-2 block text-muted">{copy.summaryHint}</span>
          </label>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="mt-8 space-y-6">
          <fieldset>
            <legend className="text-sm font-medium text-bronze">{copy.pathway}</legend>
            <div className="mt-3 grid gap-3">
              {copy.pathways.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => update({ pathway: index })}
                  className={`rounded-2xl border px-4 py-3 text-start ${
                    draft.pathway === index ? "border-bronze bg-parchment" : "border-line"
                  }`}
                  aria-pressed={draft.pathway === index}
                >
                  <span className="block font-medium text-heading">{item.title}</span>
                  <span className="mt-1 block text-sm text-muted">{item.text}</span>
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="text-sm font-medium text-bronze">{copy.language}</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {copy.languages.map((label, index) => (
                <Choice
                  key={label}
                  pressed={draft.language === index}
                  onClick={() => update({ language: index })}
                  label={label}
                />
              ))}
            </div>
          </fieldset>
        </div>
      ) : null}

      {step === 3 ? (
        <div className="mt-8">
          <h2 className="font-display text-2xl text-heading">{copy.review}</h2>
          <dl className="mt-5 grid gap-4 sm:grid-cols-2">
            <Review label={copy.capacity} value={copy.capacities[draft.capacity]} />
            <Review label={copy.name} value={draft.name} />
            <Review label={copy.email} value={draft.email} />
            <Review label={copy.emirate} value={draft.emirate} />
            <Review label={copy.sector} value={copy.sectors[draft.sector]} />
            <Review label={copy.otherParty} value={draft.otherParty} />
            <Review label={copy.pathway} value={copy.pathways[draft.pathway].title} />
            <Review label={copy.language} value={copy.languages[draft.language]} />
          </dl>
          <p className="mt-4 leading-relaxed text-ink">{draft.summary}</p>
          <label className="mt-6 flex items-start gap-3 text-sm leading-relaxed text-ink">
            <input
              type="checkbox"
              className="mt-1"
              checked={draft.consent}
              onChange={(event) => update({ consent: event.target.checked })}
            />
            <span>{copy.consent}</span>
          </label>
        </div>
      ) : null}

      {error ? (
        <p className="mt-5 text-sm text-clay" role="alert">
          {error}
        </p>
      ) : null}

      <div className="mt-8 flex items-center justify-between gap-4">
        <button
          type="button"
          className="text-sm font-semibold text-bronze disabled:opacity-40"
          onClick={() => {
            setError("");
            setStep((current) => Math.max(0, current - 1));
          }}
          disabled={step === 0}
        >
          {copy.back}
        </button>
        <button type="submit" className="rounded-full bg-bronze px-5 py-2.5 text-sm font-semibold text-white">
          {step === 3 ? copy.submit : copy.next}
        </button>
      </div>
    </form>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
}) {
  return (
    <label className="block text-sm text-bronze">
      {label}
      <input className={field} type={type} value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function Choice({
  label,
  pressed,
  onClick,
}: {
  label: string;
  pressed: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`rounded-full border px-4 py-2 text-sm ${
        pressed ? "border-bronze bg-parchment text-heading" : "border-line text-bronze"
      }`}
    >
      {label}
    </button>
  );
}

function Review({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-bronze">{label}</dt>
      <dd className="mt-1 text-ink">{value}</dd>
    </div>
  );
}
