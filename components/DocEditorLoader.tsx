"use client";

import dynamic from "next/dynamic";

// BlockNote's editor touches `window` during creation, so it can't run during Next's SSR pass.
// ssr: false only works from within a client boundary, hence this thin wrapper module —
// server components (the workspace and shared pages) import from here instead.
export const DocEditor = dynamic(() => import("@/components/DocEditor").then((m) => m.DocEditor), {
  ssr: false,
  loading: () => <p role="status" className="p-4 text-sm text-muted-foreground sm:p-6">Loading document editor…</p>,
});

export const DocViewer = dynamic(() => import("@/components/DocViewer").then((m) => m.DocViewer), {
  ssr: false,
});
