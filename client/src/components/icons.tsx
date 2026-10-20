/** Small line icons drawn for Divagram (24px grid, 1.8 stroke). No icon library needed. */
import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;
const Svg = ({ children, ...p }: P) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...p}>{children}</svg>
);

export const IconOverview = (p: P) => <Svg {...p}><rect x="3.5" y="3.5" width="7" height="7" rx="2" /><rect x="13.5" y="3.5" width="7" height="7" rx="2" /><rect x="3.5" y="13.5" width="7" height="7" rx="2" /><rect x="13.5" y="13.5" width="7" height="7" rx="2" /></Svg>;
export const IconWallet = (p: P) => <Svg {...p}><path d="M19.5 7.5V6a2 2 0 0 0-2-2H6a2.5 2.5 0 0 0 0 5h13.5a1 1 0 0 1 1 1v8a2 2 0 0 1-2 2H6a2.5 2.5 0 0 1-2.5-2.5v-11" /><path d="M16.5 14.5h.01" strokeWidth={2.6} /></Svg>;
export const IconPie = (p: P) => <Svg {...p}><path d="M20.5 13.5A8.5 8.5 0 1 1 10.5 3.6" /><path d="M14 3.3A8.5 8.5 0 0 1 20.7 10H14z" /></Svg>;
export const IconTarget = (p: P) => <Svg {...p}><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="0.8" fill="currentColor" /></Svg>;
export const IconScale = (p: P) => <Svg {...p}><path d="M12 3.5v17M7.5 20.5h9M4.5 7.5h15M12 5.5l-7.5 2M12 5.5l7.5 2" /><path d="M4.5 7.5 2 13a2.6 2.6 0 0 0 5 0z" /><path d="M19.5 7.5 17 13a2.6 2.6 0 0 0 5 0z" /></Svg>;
export const IconPin = (p: P) => <Svg {...p}><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.4" /></Svg>;
export const IconGrowth = (p: P) => <Svg {...p}><path d="M3.5 17.5 9 12l3.5 3.5 8-8" /><path d="M15 7.5h5.5V13" /></Svg>;
export const IconSettings = (p: P) => <Svg {...p}><path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="12" r="2" /><circle cx="17" cy="17" r="2" /></Svg>;
export const IconMenu = (p: P) => <Svg {...p}><path d="M4 7h16M4 12h16M4 17h10" /></Svg>;
export const IconClose = (p: P) => <Svg {...p}><path d="M6 6l12 12M18 6 6 18" /></Svg>;
export const IconChevronDown = (p: P) => <Svg {...p}><path d="m6.5 9.5 5.5 5.5 5.5-5.5" /></Svg>;
export const IconCheck = (p: P) => <Svg {...p}><path d="m5 12.5 4.5 4.5L19 7.5" /></Svg>;
export const IconRefresh = (p: P) => <Svg {...p}><path d="M20 12a8 8 0 1 1-2.6-5.9" /><path d="M20 4.5V9h-4.5" /></Svg>;
export const IconReceipt = (p: P) => <Svg {...p}><path d="M6 3.5h12v17l-2.5-1.6L13 20.5l-2.5-1.6L8 20.5 6 19.2z" /><path d="M9 8h6M9 11.5h6M9 15h3.5" /></Svg>;
export const IconCoins = (p: P) => <Svg {...p}><ellipse cx="9.5" cy="7" rx="5.5" ry="2.5" /><path d="M4 7v4c0 1.4 2.5 2.5 5.5 2.5S15 12.4 15 11V7" /><path d="M9 16.2c.2 1.3 2.6 2.3 5.5 2.3 3 0 5.5-1.1 5.5-2.5v-4c0-1.2-1.8-2.2-4.3-2.4" /></Svg>;
export const IconPercent = (p: P) => <Svg {...p}><path d="M18.5 5.5 5.5 18.5" /><circle cx="7.5" cy="7.5" r="2.3" /><circle cx="16.5" cy="16.5" r="2.3" /></Svg>;
export const IconShield = (p: P) => <Svg {...p}><path d="M12 3.5 5 6v5.5c0 4.4 3 7.8 7 9 4-1.2 7-4.6 7-9V6z" /><path d="m9 12 2.2 2.2L15.5 10" /></Svg>;
export const IconPiggy = (p: P) => <Svg {...p}><path d="M5 11a6.5 5.5 0 0 1 11.6-3.4H18l1.5-1.6v3.3a5 5 0 0 1 1 2.2h1v3h-1.4a6 6 0 0 1-2.1 2.1V20h-3v-1.4a8 8 0 0 1-3.6 0V20h-3v-2.2A5.5 5.5 0 0 1 5 11z" /><path d="M15.5 10.5h.01" strokeWidth={2.6} /><path d="M3 9.5c0 1.1.6 1.7 2 1.7" /></Svg>;
