import { lazy } from "react";
import { Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import { EmptyState } from "./components/ui";

// Each page is its own chunk, loaded when first opened.
const Overview = lazy(() => import("./pages/Overview"));
const MyFinances = lazy(() => import("./pages/MyFinances"));
const SpendingPlan = lazy(() => import("./pages/SpendingPlan"));
const Goals = lazy(() => import("./pages/Goals"));
const DecisionCenter = lazy(() => import("./pages/DecisionCenter"));
const Relocation = lazy(() => import("./pages/Relocation"));
const Investment = lazy(() => import("./pages/Investment"));
const Settings = lazy(() => import("./pages/Settings"));

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Overview />} />
        <Route path="finances" element={<MyFinances />} />
        <Route path="spending" element={<SpendingPlan />} />
        <Route path="goals" element={<Goals />} />
        <Route path="decisions" element={<DecisionCenter />} />
        <Route path="relocation" element={<Relocation />} />
        <Route path="investment" element={<Investment />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<EmptyState title="Page not found">That page does not exist.</EmptyState>} />
      </Route>
    </Routes>
  );
}
