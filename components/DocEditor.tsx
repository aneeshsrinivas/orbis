"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useUser } from "@clerk/nextjs";
import * as Y from "yjs";
import { useCreateBlockNote } from "@blocknote/react";
import { BlockNoteView } from "@blocknote/mantine";
import "@blocknote/mantine/style.css";
import type { Block } from "@blocknote/core";
import { CollaborationExtension } from "@blocknote/core/yjs";
import { saveDocContent } from "@/actions/doc";
import type { Prisma } from "@/lib/generated/prisma/client";
import { useCollaborativeDoc } from "@/hooks/use-collaborative-doc";
import { useWorkspaceEditors } from "@/components/WorkspaceEditorsContext";
import type { SupabaseYjsProvider } from "@/lib/supabase-yjs-provider";
import { toBase64 } from "@/lib/base64";
import { colorForUser } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { outpostDarkTheme } from "@/lib/blocknote-theme";

const SAVE_DEBOUNCE_MS = 1000;

type DocEditorProps = {
  workspaceId: string;
  initialContent: Block[] | null;
  initialState: string | null;
};

export function DocEditor(props: DocEditorProps) {
  const [attempt, setAttempt] = useState(0);
  return <DocumentConnection key={attempt} {...props} onRetry={() => setAttempt((value) => value + 1)} />;
}

function DocumentConnection({ workspaceId, initialContent, initialState, onRetry }: DocEditorProps & {
  onRetry: () => void;
}) {
  const { isLoaded, user } = useUser();
  const collab = useCollaborativeDoc(workspaceId, initialState);
  const [slow, setSlow] = useState(false);
  const ready = !!collab && !!user;

  useEffect(() => {
    if (ready) return;
    const timeout = setTimeout(() => setSlow(true), 8000);
    return () => clearTimeout(timeout);
  }, [ready]);

  if (!collab || !user) {
    const signedOut = isLoaded && !user;
    return (
      <div className="space-y-3 p-4 text-sm sm:p-6">
        <p role="status" className="text-muted-foreground">
          {signedOut ? "Your session ended. Reload to sign in again."
            : slow ? "The document is taking longer than expected to open." : "Loading document…"}
        </p>
        {signedOut ? (
          <Button size="sm" variant="outline" onClick={() => window.location.reload()}>Reload workspace</Button>
        ) : slow ? (
          <Button size="sm" variant="outline" onClick={onRetry}>Retry document</Button>
        ) : null}
      </div>
    );
  }

  return (
    <CollaborativeEditor
      workspaceId={workspaceId}
      initialContent={initialContent}
      doc={collab.doc}
      provider={collab.provider}
      user={{ name: user.fullName ?? user.username ?? "Anonymous", color: colorForUser(user.id) }}
    />
  );
}

// Split out so the editor is only created once the shared doc is ready — BlockNote binds to
// the Yjs fragment at creation time.
function CollaborativeEditor({
  workspaceId,
  initialContent,
  doc,
  provider,
  user,
}: Omit<DocEditorProps, "initialState"> & {
  doc: Y.Doc;
  provider: SupabaseYjsProvider;
  user: { name: string; color: string };
}) {
  const fragment = doc.getXmlFragment("document-store");
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const retrySave = useRef<(() => void) | null>(null);
  const editor = useCreateBlockNote({
    extensions: [CollaborationExtension({ fragment, user, provider })],
  });

  // Publish the live editor so the Share dialog can export it.
  const { setDocEditor } = useWorkspaceEditors();
  useEffect(() => {
    setDocEditor(editor);
    return () => setDocEditor(null);
  }, [editor, setDocEditor]);

  // Docs saved before collaboration existed only have JSON — import it once into the shared doc.
  useEffect(() => {
    if (fragment.length === 0 && initialContent?.length) {
      editor.replaceBlocks(editor.document, initialContent);
    }
  }, [editor, fragment, initialContent]);

  // Save only our own edits (remote ones are saved by whoever made them). The server merges
  // the state, and also keeps a readable JSON copy for server-side features.
  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let revision = 0;
    let active = true;
    let queue = Promise.resolve();

    const save = async () => {
      clearTimeout(timeout);
      timeout = undefined;
      const savingRevision = revision;
      if (active) setSaveStatus("saving");
      try {
        const content = JSON.parse(JSON.stringify(editor.document)) as Prisma.InputJsonValue;
        const update = toBase64(Y.encodeStateAsUpdate(doc));
        const pending = queue.then(() => saveDocContent(workspaceId, update, content));
        queue = pending.catch(() => {});
        await pending;
        if (active && revision === savingRevision) setSaveStatus("saved");
      } catch {
        if (active && revision === savingRevision) setSaveStatus("failed");
        if (!active && revision === savingRevision) toast.error("The last document changes could not be saved.");
      }
    };
    retrySave.current = () => void save();
    const handleUpdate = (_update: Uint8Array, origin: unknown) => {
      if (origin === provider) return;
      revision += 1;
      setSaveStatus("saving");
      clearTimeout(timeout);
      timeout = setTimeout(() => void save(), SAVE_DEBOUNCE_MS);
    };

    doc.on("update", handleUpdate);
    return () => {
      active = false;
      retrySave.current = null;
      doc.off("update", handleUpdate);
      if (timeout !== undefined) void save();
    };
  }, [doc, editor, provider, workspaceId]);

  return (
    <div className="relative h-full">
      <div className="h-full overflow-y-auto pt-6 pb-12">
        <BlockNoteView editor={editor} theme={outpostDarkTheme} />
      </div>
      {saveStatus !== "idle" && (
        <div className="absolute right-3 bottom-3 flex items-center gap-2 rounded-md border border-white/10 bg-card px-3 py-2 text-xs">
          <span role="status">
            {saveStatus === "saving" && "Saving document…"}
            {saveStatus === "saved" && "Document saved"}
            {saveStatus === "failed" && "Document save failed"}
          </span>
          {saveStatus === "failed" && (
            <button type="button" className="font-medium text-primary underline"
              onClick={() => retrySave.current?.()}>Retry save</button>
          )}
        </div>
      )}
    </div>
  );
}
