import type { ReactNode } from "react";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";

export function WorkspaceSurfaces({ view, documentPane, canvasPane }: {
  view: "doc" | "both" | "canvas";
  documentPane: ReactNode;
  canvasPane: ReactNode;
}) {
  if (view !== "both") {
    return (
      <div key={view} className="min-h-0 flex-1 overflow-hidden">
        {view === "doc" ? documentPane : canvasPane}
      </div>
    );
  }

  return (
    <ResizablePanelGroup orientation="horizontal" className="min-h-0 flex-1">
      <ResizablePanel id="workspace-document" defaultSize="35%" minSize="20%">
        {documentPane}
      </ResizablePanel>
      <ResizableHandle withHandle />
      <ResizablePanel id="workspace-canvas" defaultSize="65%" minSize="20%">
        {canvasPane}
      </ResizablePanel>
    </ResizablePanelGroup>
  );
}
