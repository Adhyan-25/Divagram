import { useProfile } from "../../features/ProfileContext";
import { IconMenu, IconRefresh } from "../icons";
import { Segmented, Select } from "../ui";
import { PERIODS } from "./nav";
import { ModeToggle } from "./ModeToggle";

const roundBtn = "grid h-11 w-11 shrink-0 place-items-center rounded-full bg-sidebar text-brand transition hover:bg-lime";

export function Header({ title, onMenu, theme, onThemeChange }: { title: string; onMenu: () => void; theme: "light" | "dark"; onThemeChange: (theme: "light" | "dark") => void }) {
  const { profiles, activeId, setActiveId, profile, period, setPeriod, refresh } = useProfile();
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-canvas/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1180px] flex-wrap items-center gap-x-3 gap-y-2.5 px-4 py-3 sm:px-8 sm:py-4">
        <button className={`${roundBtn} lg:hidden`} aria-label="Open navigation" onClick={onMenu}><IconMenu className="h-5 w-5" /></button>
        <h1 className="mr-auto text-[24px] leading-tight sm:text-[28px]">{title}</h1>
        {profiles.length > 1 && (
          <Select compact align="right" ariaLabel="Active profile" className="w-[210px] max-w-[60vw]" value={activeId ?? ""} onChange={(v) => setActiveId(v)}
            options={profiles.map((p) => ({ value: p.id, label: p.name }))} />
        )}
        <Segmented ariaLabel="Show amounts" value={period} onChange={setPeriod} options={PERIODS} />
        <ModeToggle theme={theme} onChange={onThemeChange} />
        {profile && <button className={roundBtn} aria-label="Refresh figures" title="Refresh figures" onClick={() => refresh()}><IconRefresh className="h-[18px] w-[18px]" /></button>}
      </div>
    </header>
  );
}
