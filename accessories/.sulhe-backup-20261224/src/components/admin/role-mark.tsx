import { Briefcase, Building2, Cpu, Gavel, Landmark, ShieldCheck, UserRound, type LucideIcon } from "lucide-react";

const ROLE_MARK: { test: RegExp; icon: LucideIcon; tone: string }[] = [
  { test: /case manager|مدير القضية/i, icon: Briefcase, tone: "manager" },
  { test: /arbitrator|المحكم/i, icon: Gavel, tone: "arbitrator" },
  { test: /lender|الممول/i, icon: Building2, tone: "lender" },
  { test: /platform|المنصة/i, icon: Cpu, tone: "platform" },
  { test: /customer|العميل/i, icon: UserRound, tone: "customer" },
  { test: /finance|المالية/i, icon: Landmark, tone: "finance" },
  { test: /admin|مسؤول/i, icon: ShieldCheck, tone: "admin" },
];

export function RoleMark({ name }: { name: string }) {
  const hit = ROLE_MARK.find((item) => item.test.test(name));
  if (!hit) return <>{name || "—"}</>;
  const Icon = hit.icon;
  return (
    <span className="pm-rolechip" data-tone={hit.tone}>
      <i>
        <Icon size={13} strokeWidth={2.15} aria-hidden />
      </i>
      {name}
    </span>
  );
}
