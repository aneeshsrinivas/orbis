"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import type { Editor } from "tldraw";
import type { BlockNoteEditor } from "@blocknote/core";

// Shares the live canvas (tldraw) and doc (BlockNote) editors with header UI that lives outside
// their panels — the agent chat panel drives the canvas, and the Share dialog exports both.
// Each editor is null while its panel isn't mounted (e.g. the Document-only view has no canvas).
const WorkspaceEditorsContext = createContext<{
  isAgentOpen: boolean;
  setAgentOpen: (open: boolean) => void;
  queueCanvasSave: (save: () => Promise<void>) => Promise<void>;
  canvasEditor: Editor | null;
  setCanvasEditor: (editor: Editor | null) => void;
  docEditor: BlockNoteEditor | null;
  setDocEditor: (editor: BlockNoteEditor | null) => void;
} | null>(null);

export function WorkspaceEditorsProvider({ children, initiallyOpenAgent }: {
  children: ReactNode;
  initiallyOpenAgent: boolean;
}) {
  const [isAgentOpen, setAgentOpen] = useState(initiallyOpenAgent);
  const [canvasEditor, setCanvasEditor] = useState<Editor | null>(null);
  const [docEditor, setDocEditor] = useState<BlockNoteEditor | null>(null);
  const canvasSaveQueue = useRef(Promise.resolve());

  const queueCanvasSave = useCallback((save: () => Promise<void>) => {
    // Keep a previous panel's pending write ahead of newer writes after a view switch.
    const pending = canvasSaveQueue.current.then(save);
    canvasSaveQueue.current = pending.catch(() => {});
    return pending;
  }, []);
  return (
    <WorkspaceEditorsContext.Provider value={{ canvasEditor, setCanvasEditor, docEditor, setDocEditor, queueCanvasSave, isAgentOpen, setAgentOpen }}>
      {children}
    </WorkspaceEditorsContext.Provider>
  );
}

export function useWorkspaceEditors() {
  const ctx = useContext(WorkspaceEditorsContext);
  if (!ctx) throw new Error("useWorkspaceEditors must be used within a WorkspaceEditorsProvider");
  return ctx;
}
