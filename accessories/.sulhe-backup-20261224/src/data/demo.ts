import { SEED_CHATS, seedActivities } from "@/data/chat";
import { sampleInbox } from "@/data/mail";
import { mastersFor, usersFor } from "@/data/masters";
import { flowFor, seedCases, type DatasetKey } from "@/data/registry";
import type { CurrencyCode } from "@/lib/currency";

export function demoPack(dataset: DatasetKey) {
  const cases = seedCases(dataset);
  const users = usersFor(dataset);
  const lead = cases.find((file) => file.id === "1042")!;
  const other = cases.find((file) => file.id === "1048")!;
  const heard = cases.find((file) => file.id === "1093")!;
  const lender = users.find((user) => user.role === "lender")!;
  return {
    cases,
    users,
    masters: structuredClone(mastersFor(dataset)),
    flow: flowFor(dataset),
    activities: seedActivities(lead.lender),
    chats: SEED_CHATS.map((thread) => (thread.caseId === "1042" ? { ...thread, title: `${lead.caseNumber} · ${lead.customer}` } : thread)),
    mail: sampleInbox({
      name: lead.customer,
      email: lead.email,
      hearingCase: lead.caseNumber,
      lenderName: lender.name,
      lenderEmail: lender.email,
      arbitrator: heard.arbitrator,
      other: other.customer,
      otherEmail: other.email,
      otherLoan: other.loanNumber,
    }),
    currency: (dataset === "in" ? "INR" : "AED") as CurrencyCode,
  };
}
