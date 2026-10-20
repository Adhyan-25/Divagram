import { useId } from "react";
import { IconCheck } from "../icons";

export function Check({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (b: boolean) => void; hint?: string }) {
  const id = useId();
  return (
    <div className="flex items-start gap-2.5">
      <span className="relative mt-[3px] inline-flex h-[18px] w-[18px] shrink-0">
        <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)}
          className="peer h-full w-full cursor-pointer appearance-none rounded-md border-[1.5px] border-[#c3cfc0] bg-surface transition checked:border-brand checked:bg-brand hover:border-brand/70" />
        <IconCheck className="pointer-events-none absolute inset-0 m-auto h-3.5 w-3.5 text-white opacity-0 peer-checked:opacity-100" strokeWidth={3} />
      </span>
      <label htmlFor={id} className="cursor-pointer text-[14px] leading-snug">{label}{hint && <span className="hint block">{hint}</span>}</label>
    </div>
  );
}
