"use client";

import { useState } from "react";
import type { Dictionary } from "@/content/en";

const field =
  "mt-2 w-full rounded-xl border border-line bg-white px-4 py-3 text-ink outline-none focus:border-bronze";

export function ContactForm({ t }: { t: Dictionary }) {
  const copy = t.contactPage.form;
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState({
    name: "",
    email: "",
    organisation: "",
    topic: t.contactPage.topics[0],
    message: "",
  });

  if (sent) {
    return (
      <div className="rounded-3xl border border-line bg-card p-6 sm:p-10">
        <h2 className="font-display text-3xl text-heading">{copy.successTitle}</h2>
        <p className="mt-3 leading-relaxed text-muted">{copy.success}</p>
        <button type="button" className="mt-6 font-semibold text-palm" onClick={() => setSent(false)}>
          {copy.again}
        </button>
      </div>
    );
  }

  return (
    <form
      className="rounded-3xl border border-line bg-card p-6 sm:p-10"
      onSubmit={(event) => {
        event.preventDefault();
        if (draft.name.trim().length < 2) {
          setError(copy.errors.name);
          return;
        }
        if (!draft.email.includes("@")) {
          setError(copy.errors.email);
          return;
        }
        if (draft.message.trim().length < 8) {
          setError(copy.errors.message);
          return;
        }
        setError("");
        setSent(true);
      }}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block text-sm text-bronze">
          {copy.name}
          <input className={field} value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
        </label>
        <label className="block text-sm text-bronze">
          {copy.email}
          <input className={field} type="email" value={draft.email} onChange={(event) => setDraft({ ...draft, email: event.target.value })} />
        </label>
        <label className="block text-sm text-bronze">
          {copy.organisation}
          <input className={field} value={draft.organisation} onChange={(event) => setDraft({ ...draft, organisation: event.target.value })} />
        </label>
        <label className="block text-sm text-bronze">
          {copy.topic}
          <select className={field} value={draft.topic} onChange={(event) => setDraft({ ...draft, topic: event.target.value })}>
            {t.contactPage.topics.map((topic) => (
              <option key={topic}>{topic}</option>
            ))}
          </select>
        </label>
        <label className="block text-sm text-bronze sm:col-span-2">
          {copy.message}
          <textarea className={`${field} min-h-32`} value={draft.message} onChange={(event) => setDraft({ ...draft, message: event.target.value })} />
        </label>
      </div>
      {error ? (
        <p className="mt-4 text-sm text-clay" role="alert">
          {error}
        </p>
      ) : null}
      <button type="submit" className="mt-6 rounded-full bg-bronze px-5 py-2.5 text-sm font-semibold text-white">
        {copy.send}
      </button>
    </form>
  );
}
