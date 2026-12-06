type ThemeMode = "light" | "dark";

export function ModeToggle({ theme, onChange }: { theme: ThemeMode; onChange: (theme: ThemeMode) => void }) {
  return (
    <div className="flex shrink-0 items-center gap-1 rounded-full border border-line bg-soft p-1" role="group" aria-label="Color mode">
      <button type="button" aria-pressed={theme === "light"} onClick={() => onChange("light")}
        className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${theme === "light" ? "bg-surface text-brand shadow-sm" : "text-muted hover:text-ink"}`}>
        <span aria-hidden="true">☀</span> Light
      </button>
      <button type="button" aria-pressed={theme === "dark"} onClick={() => onChange("dark")}
        className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${theme === "dark" ? "bg-surface text-brand shadow-sm" : "text-muted hover:text-ink"}`}>
        <span aria-hidden="true">☾</span> Dark
      </button>
    </div>
  );
}
