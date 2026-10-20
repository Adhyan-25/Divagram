import type { ReactNode } from "react";
import { Notice } from "./Notice";
import { Btn } from "./Button";

export function Spinner({ label = "Loading" }: { label?: string }) {
  return <div className="flex items-center gap-2.5 py-6 text-[14px] text-muted" role="status"><span className="h-4 w-4 animate-spin rounded-full border-2 border-sidebar border-t-brand" />{label}…</div>;
}
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return <Notice tone="critical" title="Something went wrong"><p>{message}</p>{onRetry && <Btn variant="quiet" className="mt-2" onClick={onRetry}>Try again</Btn>}</Notice>;
}
export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-card border border-dashed border-brand/25 bg-surface px-6 py-12 text-center">
      <h3 className="text-[22px] font-bold">{title}</h3>
      {children && <p className="mx-auto mt-2 max-w-md text-[14px] text-muted">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
