import type { ButtonHTMLAttributes } from "react";

// Written out in full so Tailwind keeps every variant in the build.
const btnCls = { primary: "btn-primary", quiet: "btn-quiet", danger: "btn-danger" } as const;
export function Btn({ variant = "primary", className = "", ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof btnCls }) {
  return <button type="button" className={`btn ${btnCls[variant]} ${className}`} {...p} />;
}
