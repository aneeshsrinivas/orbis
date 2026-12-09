"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { getActivePromptUsage } from "@/actions/usage";

type Usage = Awaited<ReturnType<typeof getActivePromptUsage>>;

const USAGE_CHANGED_EVENT = "outpost:prompt-usage-changed";

// Called after an agent response, so the header count stays current without a reload.
export function refreshPromptUsage() {
  window.dispatchEvent(new Event(USAGE_CHANGED_EVENT));
}

// Header status pill for the current context (personal account or the selected org):
// shows this month's agent prompt usage as a readable status indicator.
export function PlanButton({ upgradeOnlyWhenOut = false }: { upgradeOnlyWhenOut?: boolean }) {
  void upgradeOnlyWhenOut;
  const { orgId } = useAuth();
  const [usage, setUsage] = useState<Usage>(null);

  // Refetch when switching between the personal account and an org, and after agent responses.
  useEffect(() => {
    let cancelled = false;
    const load = () => getActivePromptUsage().then((next) => !cancelled && setUsage(next));
    load();
    window.addEventListener(USAGE_CHANGED_EVENT, load);
    return () => {
      cancelled = true;
      window.removeEventListener(USAGE_CHANGED_EVENT, load);
    };
  }, [orgId]);

  if (!usage) return null;

  const { used, limit } = usage;
  const isOut = used >= limit;

  return (
    <div
      title={`${used.toLocaleString()} of ${limit.toLocaleString()} AI prompts used this month`}
      className="flex h-8 items-center gap-2.5 rounded-full border border-white/10 bg-white/3 px-3 text-xs"
    >
      <span className="h-1.5 w-10 overflow-hidden rounded-full bg-white/10">
        <span
          className={`block h-full rounded-full ${isOut ? "bg-destructive" : "bg-primary"}`}
          style={{ width: `${Math.min(100, (used / limit) * 100)}%` }}
        />
      </span>
      <span className={`tabular-nums ${isOut ? "text-destructive" : "text-muted-foreground"}`}>
        {used.toLocaleString()} of {limit.toLocaleString()} AI prompts used
      </span>
    </div>
  );
}
