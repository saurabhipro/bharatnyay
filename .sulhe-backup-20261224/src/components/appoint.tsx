"use client";

import { useEffect, useMemo, useState } from "react";
import { RegistryProvider, useRegistry } from "@/components/admin/store";
import { Container } from "@/components/ui";
import { formatWhen, nextFreeSlots } from "@/lib/slots";
import { localePath, type Locale } from "@/lib/paths";

export function AppointGate({ locale, id }: { locale: Locale; id: string }) {
  return (
    <RegistryProvider>
      <AppointScreen locale={locale} id={id} />
    </RegistryProvider>
  );
}

const PORTRAITS = [
  { skin: "#e8c4a8", hair: "#2c2118", shirt: "#1e3a5f", lip: "#c4847a" },
  { skin: "#d7a88a", hair: "#111111", shirt: "#3d4f38", lip: "#b86b62" },
  { skin: "#f2d3c3", hair: "#5a3a28", shirt: "#5c3d55", lip: "#d08980" },
];

function Portrait({ name, index }: { name: string; index: number }) {
  const face = PORTRAITS[index % PORTRAITS.length];
  const long = index % 3 === 2;
  return (
    <svg viewBox="0 0 80 80" className="h-20 w-20 shrink-0 rounded-2xl" role="img" aria-label={name}>
      <rect width="80" height="80" fill="#eef2f6" />
      <circle cx="40" cy="34" r="16" fill={face.skin} />
      <path d={long ? "M22 30c2-16 34-16 36 2 0 8-4 12-6 14H28c-2-2-6-6-6-16z" : "M24 28c1-12 31-14 33 2 1 6-2 10-4 12H28c-3-2-5-6-4-14z"} fill={face.hair} />
      {index % 3 === 1 ? <path d="M28 42c2 8 22 8 24 0 0 6-4 10-12 10s-12-4-12-10z" fill={face.hair} opacity="0.85" /> : null}
      <circle cx="34" cy="34" r="1.4" fill="#2b2118" />
      <circle cx="46" cy="34" r="1.4" fill="#2b2118" />
      <path d="M36 40c1.4 1.4 6.6 1.4 8 0" stroke={face.lip} strokeWidth="1.3" fill="none" strokeLinecap="round" />
      <path d="M16 80c2-16 14-22 24-22s22 6 24 22" fill={face.shirt} />
    </svg>
  );
}

function AppointScreen({ locale, id }: { locale: Locale; id: string }) {
  const registry = useRegistry();
  const file = registry.allCases.find((item) => item.id === id);
  const ar = locale === "ar";
  const t = (en: string, arabic: string) => (ar ? arabic : en);
  const [choice, setChoice] = useState("");
  const [done, setDone] = useState("");
  const [fault, setFault] = useState("");
  const [mounted, setMounted] = useState(false);
  const panel = registry.users.filter((user) => user.active && user.role === "arbitrator");
  const beforeHearing = Boolean(file && ["commencement", "notice_1", "notice_2", "notice_3"].includes(file.milestone));
  const open = Boolean(file && file.appointment !== "claimant" && (beforeHearing || !file.arbitrator) && file.appointment !== "institution");
  const slots = useMemo(() => {
    const map = new Map<string, string>();
    if (!file) return map;
    for (const person of panel) {
      const next = nextFreeSlots(registry.allCases, person.name, registry.prefs.dataset, 1, file.id)[0];
      if (next) map.set(person.name, formatWhen(next));
    }
    return map;
    // Panel names are derived from registry.users, which is covered by registry.cases' sibling state via users below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file, registry.users, registry.allCases, registry.prefs.dataset]);

  useEffect(() => setMounted(true), []);

  if (!mounted) {
    return (
      <Container className="max-w-2xl py-16">
        <p className="text-muted">{t("Opening the notice…", "جارٍ فتح الإخطار…")}</p>
      </Container>
    );
  }

  if (!file) {
    return (
      <Container className="max-w-2xl py-16">
        <h1 className="font-display text-3xl text-heading">{t("This notice is not on file", "هذا الإخطار غير موجود")}</h1>
        <p className="mt-3 text-muted">{t("The link does not match a case in this registry.", "الرابط لا يطابق قضية في هذا السجل.")}</p>
      </Container>
    );
  }

  const hearing = file.hearings.find((line) => line.code === "hearing_1");
  const seated = file.arbitrator;

  function confirm() {
    if (!choice) return;
    const result = registry.appointFromNotice(file!.id, choice);
    if (result === "ok") {
      setDone(choice);
      setFault("");
      return;
    }
    setFault(result === "full" ? "full" : "closed");
  }

  return (
    <Container className="max-w-2xl py-14">
      <p className="text-sm text-bronze">{file.caseNumber}</p>
      <h1 className="font-display mt-2 text-3xl text-heading">{t("Choose the arbitrator", "اختيار المحكم")}</h1>
      <p className="mt-3 text-muted">
        {t(
          `${file.claimant} has asked ${file.customer} to appoint the sole arbitrator for this file. The first hearing is booked on the next free hour of the person you choose.`,
          `طلب ${file.claimant} من ${file.customer} تعيين المحكم الفرد لهذه القضية. تُحجز الجلسة الأولى في أقرب ساعة متاحة لمن تختاره.`,
        )}
      </p>
      <dl className="mt-6 grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl border border-line bg-white px-4 py-3">
          <dt className="text-muted">{t("Claimant", "المدعي")}</dt>
          <dd className="mt-1 font-medium text-ink">{file.claimant}</dd>
        </div>
        <div className="rounded-xl border border-line bg-white px-4 py-3">
          <dt className="text-muted">{t("Respondent", "المدعى عليه")}</dt>
          <dd className="mt-1 font-medium text-ink">{file.customer}</dd>
        </div>
      </dl>

      {open && !done ? (
        <>
          <ul className="mt-8 space-y-3">
            {panel.map((person, index) => {
              const when = slots.get(person.name);
              const on = choice === person.name;
              return (
                <li key={person.id}>
                  <button
                    type="button"
                    disabled={!when}
                    onClick={() => setChoice(person.name)}
                    className={`flex w-full items-center gap-4 rounded-2xl border bg-white px-4 py-4 text-start disabled:opacity-50 ${on ? "border-heading ring-2 ring-heading/20" : "border-line"}`}
                  >
                    <Portrait name={person.name} index={index} />
                    <span className="min-w-0 flex-1">
                      <b className="block text-ink">{person.name}</b>
                      <span className="mt-1 block text-sm text-muted">{person.notes}</span>
                      <span className="mt-1 block text-sm text-muted">{person.email}</span>
                      <span className="mt-1 block text-sm text-ink">{when ? t(`Next free hour: ${when}`, `أقرب ساعة: ${when}`) : t("No free hour in the next weeks", "لا توجد ساعة متاحة في الأسابيع القادمة")}</span>
                    </span>
                    <span className="shrink-0 text-sm font-medium text-heading">{on ? t("Selected", "مختار") : t("Select", "اختيار")}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {choice ? (
            <div className="mt-6 rounded-2xl border border-line bg-white px-5 py-5">
              <p className="text-sm text-bronze">{t("Hearing 1", "الجلسة الأولى")}</p>
              <p className="font-display mt-1 text-2xl text-heading">{slots.get(choice)}</p>
              <p className="mt-2 text-sm text-muted">
                {t(
                  `${choice} is free at this time. Confirm once to list Hearing 1 and move the case to that stage.`,
                  `${choice} متفرغ في هذا الموعد. أكّد مرة واحدة لإدراج الجلسة الأولى ونقل القضية إلى تلك المرحلة.`,
                )}
              </p>
              {fault === "full" ? <p className="mt-3 text-sm text-bronze">{t("That arbitrator has no free hour.", "لا توجد ساعة متاحة لهذا المحكم.")}</p> : null}
              {fault === "closed" ? <p className="mt-3 text-sm text-bronze">{t("This file already has an arbitrator.", "هذه القضية لديها محكم بالفعل.")}</p> : null}
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" className="rounded-full bg-heading px-5 py-2 text-sm text-white" onClick={confirm}>
                  {t("Confirm Hearing 1", "تأكيد الجلسة الأولى")}
                </button>
                <button type="button" className="rounded-full border border-line px-5 py-2 text-sm text-ink" onClick={() => setChoice("")}>
                  {t("Choose someone else", "اختيار شخص آخر")}
                </button>
              </div>
            </div>
          ) : (
            <p className="mt-4 text-sm text-muted">{t("Select one arbitrator. The hearing date appears here for you to confirm.", "اختر محكماً واحداً. يظهر موعد الجلسة هنا للتأكيد.")}</p>
          )}
        </>
      ) : (
        <div className="mt-8 rounded-2xl border border-line bg-white px-5 py-5">
          <p className="text-sm text-bronze">
            {file.appointment === "claimant" || done
              ? t("Chosen once. The case is at Hearing 1.", "تم الاختيار مرة واحدة. القضية في الجلسة الأولى.")
              : file.appointment === "institution"
                ? t("Appointed by the institution", "عيّنته المؤسسة")
                : t("On the file", "مدرج في الملف")}
          </p>
          <h2 className="font-display mt-2 text-2xl text-heading">{done || seated}</h2>
          {hearing?.when ? (
            <p className="mt-2 text-ink">
              {t("Hearing 1", "الجلسة الأولى")}: {hearing.when}
              {hearing.mode ? ` · ${hearing.mode}` : ""}
            </p>
          ) : null}
          <p className="mt-3 text-sm text-muted">
            {t("This choice cannot be changed from the notice. Later sittings stay with the same arbitrator.", "لا يمكن تغيير هذا الاختيار من الإخطار. تبقى الجلسات التالية مع المحكم نفسه.")}
          </p>
        </div>
      )}
      <p className="mt-8 text-xs text-muted">
        <a className="underline" href={localePath(locale, `/workspace/matters/${file.id}`)}>
          {t("Open the case in the registry", "فتح القضية في السجل")}
        </a>
      </p>
    </Container>
  );
}
