import { useState } from "react";
import { useProfile } from "../features/ProfileContext";
import { Btn, EmptyState } from "./ui";
import { describeError } from "../services/api";

/** Pages that need a profile are wrapped so every one shows the same first-run state. */
export function NeedsProfile({ children }: { children: (p: NonNullable<ReturnType<typeof useProfile>["profile"]>) => JSX.Element }) {
  const { profile, createDemo, createBlank } = useProfile();
  const [err, setErr] = useState<string | null>(null);
  if (profile) return children(profile);
  const run = (f: () => Promise<void>) => f().catch((e) => setErr(describeError(e)));
  return (
    <EmptyState title="Start with a profile" action={<div className="flex flex-wrap justify-center gap-3"><Btn onClick={() => run(createDemo)}>Load the demo profile</Btn><Btn variant="quiet" onClick={() => run(createBlank)}>Start with my own numbers</Btn></div>}>
      Every calculation in Divagram is built from one financial profile. The demo is a coherent example you can explore; your own starts empty.
      {err && <span className="mt-2 block text-bad">{err}</span>}
    </EmptyState>
  );
}
