import type { ReactNode } from "react";

export function Section({ title, aside, children, className = "" }: { title?: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card p-5 sm:p-6 ${className}`}>
      {(title || aside) && <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">{title && <h2 className="text-[18px]">{title}</h2>}{aside}</div>}
      {children}
    </section>
  );
}
