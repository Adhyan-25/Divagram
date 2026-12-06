import { Suspense, useEffect, useRef, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import ErrorBoundary from "./ErrorBoundary";
import { useProfile } from "../features/ProfileContext";
import { Spinner, ErrorState } from "./ui";
import { Header } from "./shell/Header";
import { MobileNav, Sidebar } from "./shell/Sidebar";
import { titleFor } from "./shell/nav";

/** The app shell: sidebar, header and the current page. */
export default function Layout() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    try {
      const requested = new URLSearchParams(window.location.search).get("theme");
      if (requested === "dark" || requested === "light") return requested;
      return localStorage.getItem("divagram-theme") === "dark" ? "dark" : "light";
    }
    catch { return "light"; }
  });
  const { ready, error } = useProfile();
  const latestPortfolioRequest = useRef(-1);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    try { localStorage.setItem("divagram-theme", theme); } catch { /* storage may be blocked */ }
  }, [theme]);
  useEffect(() => {
    const handlePortfolioTheme = (event: MessageEvent) => {
      const message = event.data;
      const trustedOrigin = event.origin === "https://adhyan-25.github.io"
        || event.origin === "https://portfolio-mocha-phi-xhl5xlv3sa.vercel.app"
        || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(event.origin);
      if (event.source !== window.parent || !trustedOrigin) return;
      if (message?.type !== "portfolio:set-theme") return;
      if ((message.theme !== "light" && message.theme !== "dark") || !Number.isInteger(message.requestId)) return;
      if (message.requestId < latestPortfolioRequest.current) return;

      latestPortfolioRequest.current = message.requestId;
      document.documentElement.dataset.theme = message.theme;
      document.documentElement.style.colorScheme = message.theme;
      try { localStorage.setItem("divagram-theme", message.theme); } catch { /* storage may be blocked */ }
      setTheme(message.theme);

      // Acknowledge after React has rendered and the browser has had a paint opportunity.
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
        if (latestPortfolioRequest.current !== message.requestId) return;
        window.parent.postMessage(
          { type: "portfolio:theme-applied", theme: message.theme, requestId: message.requestId },
          event.origin,
        );
      }));
    };
    window.addEventListener("message", handlePortfolioTheme);
    let parentOrigin: string | null = null;
    try {
      const candidate = new URL(document.referrer).origin;
      if (candidate === "https://adhyan-25.github.io"
        || candidate === "https://portfolio-mocha-phi-xhl5xlv3sa.vercel.app"
        || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(candidate)) {
        parentOrigin = candidate;
      }
    } catch { /* direct visits have no portfolio referrer */ }
    if (parentOrigin && window.parent !== window) {
      window.parent.postMessage({ type: "portfolio:theme-ready" }, parentOrigin);
    }
    return () => window.removeEventListener("message", handlePortfolioTheme);
  }, []);
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [open]);
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      <Sidebar />
      {open && <MobileNav onClose={() => setOpen(false)} />}
      <div className="min-w-0">
        <Header title={titleFor(pathname)} onMenu={() => setOpen(true)} theme={theme} onThemeChange={setTheme} />
        <main className="mx-auto max-w-[1180px] px-4 py-6 sm:px-8 sm:py-8">
          {!ready ? <Spinner label="Loading your finances" /> : error ? <ErrorState message={error} onRetry={() => window.location.reload()} /> : (
            <ErrorBoundary resetKey={pathname}><Suspense fallback={<Spinner label="Loading page" />}><Outlet /></Suspense></ErrorBoundary>
          )}
        </main>
      </div>
    </div>
  );
}
