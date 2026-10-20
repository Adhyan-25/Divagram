import type { ComponentType, SVGProps } from "react";
import type { Period } from "../../features/ProfileContext";
import { IconGrowth, IconOverview, IconPie, IconPin, IconScale, IconSettings, IconTarget, IconWallet } from "../icons";

export const NAV: { to: string; label: string; icon: ComponentType<SVGProps<SVGSVGElement>> }[] = [
  { to: "/", label: "Overview", icon: IconOverview },
  { to: "/finances", label: "My Finances", icon: IconWallet },
  { to: "/spending", label: "Spending Plan", icon: IconPie },
  { to: "/goals", label: "Goals", icon: IconTarget },
  { to: "/decisions", label: "Decision Center", icon: IconScale },
  { to: "/relocation", label: "Smart Relocation", icon: IconPin },
  { to: "/investment", label: "Investment Planning", icon: IconGrowth },
  { to: "/settings", label: "Settings", icon: IconSettings },
];

export const PERIODS: { value: Period; label: string }[] = [{ value: "month", label: "Monthly" }, { value: "quarter", label: "Quarterly" }, { value: "year", label: "Yearly" }];

/** The page title for a path: the matching menu item's label. */
export const titleFor = (pathname: string) => NAV.find((n) => (n.to === "/" ? pathname === "/" : pathname.startsWith(n.to)))?.label ?? "Divagram";
