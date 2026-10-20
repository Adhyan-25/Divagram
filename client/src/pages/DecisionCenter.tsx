import { useSearchParams } from "react-router-dom";
import { NeedsProfile } from "../components/NeedsProfile";
import { Tabs } from "../components/ui";
import { PurchaseTab } from "./decisions/PurchaseTab";
import { JobOffersTab } from "./decisions/JobOffersTab";
import { DebtTab } from "./decisions/DebtTab";

type Tab = "purchase" | "jobs" | "debt";
export default function DecisionCenter() {
  const [sp, setSp] = useSearchParams();
  const tab = (["purchase", "jobs", "debt"].includes(sp.get("tab") ?? "") ? sp.get("tab") : "purchase") as Tab;
  return (
    <NeedsProfile>{(p) => (
      <div className="space-y-7">
        <p className="max-w-3xl text-[14.5px] text-muted">Each tool below runs on your saved profile, so a purchase, a new job or a repayment plan is judged against your real commitments, reserve and goals. Nothing here changes your saved numbers.</p>
        <Tabs<Tab> value={tab} onChange={(t) => setSp({ tab: t })} tabs={[{ id: "purchase", label: "Purchase advisor" }, { id: "jobs", label: "Job offers" }, { id: "debt", label: "Debt and EMI" }]} />
        {tab === "purchase" && <PurchaseTab profile={p} />}{tab === "jobs" && <JobOffersTab profile={p} />}{tab === "debt" && <DebtTab profile={p} />}
      </div>
    )}</NeedsProfile>
  );
}
