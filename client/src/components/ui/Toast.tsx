import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

// Toasts for success feedback
const ToastCtx = createContext<(msg: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(null), 3500); return () => clearTimeout(t); }, [msg]);
  return (
    <ToastCtx.Provider value={setMsg}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed bottom-4 right-4 z-50">{msg && <div className="pointer-events-auto rounded-xl bg-brand-deep px-4 py-3 text-[14px] font-medium text-white shadow-pop">{msg}</div>}</div>
    </ToastCtx.Provider>
  );
}
