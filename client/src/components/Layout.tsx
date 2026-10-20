import { Suspense, useEffect, useState } from "react";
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
  const { ready, error } = useProfile();
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [open]);
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      <Sidebar />
      {open && <MobileNav onClose={() => setOpen(false)} />}
      <div className="min-w-0">
        <Header title={titleFor(pathname)} onMenu={() => setOpen(true)} />
        <main className="mx-auto max-w-[1180px] px-4 py-6 sm:px-8 sm:py-8">
          {!ready ? <Spinner label="Loading your finances" /> : error ? <ErrorState message={error} onRetry={() => window.location.reload()} /> : (
            <ErrorBoundary resetKey={pathname}><Suspense fallback={<Spinner label="Loading page" />}><Outlet /></Suspense></ErrorBoundary>
          )}
        </main>
      </div>
    </div>
  );
}
