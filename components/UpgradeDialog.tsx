"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import Link from "next/link";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { FREE_MONTHLY_PROMPTS, FREE_WORKSPACE_LIMIT } from "@/lib/plan-limits";

type UpgradeReason = { title: string; description?: string };

const DEFAULT_REASON: UpgradeReason = {
  title: "Free plan limit reached",
  description: `This demo includes ${FREE_WORKSPACE_LIMIT} workspaces and ${FREE_MONTHLY_PROMPTS} AI prompts per calendar month.`,
};

const UpgradeDialogContext = createContext<(reason?: UpgradeReason) => void>(() => {});

// Shows a clear limit/entitlement notice when a user hits a free-plan boundary.
export function UpgradeDialogProvider({ children }: { children: ReactNode }) {
  const [reason, setReason] = useState<UpgradeReason | null>(null);
  const close = () => setReason(null);

  return (
    <UpgradeDialogContext.Provider value={(next) => setReason(next ?? DEFAULT_REASON)}>
      {children}
      <Dialog open={reason !== null} onOpenChange={(open) => !open && close()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{reason?.title}</DialogTitle>
            {reason?.description && <DialogDescription>{reason.description}</DialogDescription>}
          </DialogHeader>
          <div className="rounded-lg border border-white/10 bg-white/3 p-3 text-xs text-muted-foreground space-y-1.5">
            <p className="font-medium text-foreground">Current demo limits</p>
            <ul className="list-disc pl-4 space-y-1">
              <li>Up to {FREE_WORKSPACE_LIMIT} workspaces</li>
              <li>Up to {FREE_MONTHLY_PROMPTS} AI prompts per calendar month</li>
              <li>Public sharing and PDF export require a paid plan</li>
            </ul>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button asChild variant="outline" size="sm" onClick={close}>
              <Link href="/workspaces">Manage workspaces</Link>
            </Button>
            <Button size="sm" onClick={close}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </UpgradeDialogContext.Provider>
  );
}

export function useUpgradeDialog() {
  return useContext(UpgradeDialogContext);
}
