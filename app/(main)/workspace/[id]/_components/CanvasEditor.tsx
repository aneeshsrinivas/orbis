"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useUser } from "@clerk/nextjs";
import {
  Tldraw,
  ErrorBoundary,
  atom,
  useValue,
  computed,
  createTLCurrentUser,
  createUserId,
  getUserPreferences,
  UserRecordType,
  DefaultToolbar,
  DefaultToolbarContent,
  inlineBase64AssetStore,
  defaultShapeUtils,
  defaultBindingUtils,
  type Editor,
  type TLEditorSnapshot,
  type TLComponents,
  type TLStoreSnapshot,
} from "tldraw";
import { useSync, useSyncDemo } from "@tldraw/sync";
import "tldraw/tldraw.css";
import { saveCanvasContent } from "@/actions/canvas";
import type { Prisma } from "@/lib/generated/prisma/client";
import { EntityTableShapeUtil } from "@/components/EntityTable/EntityTableShapeUtil";
import { AddEntityTableButton } from "@/components/EntityTable/AddEntityTableButton";
import { snapArrowBindingToRow } from "@/components/EntityTable/snapArrowToRow";
import { useWorkspaceEditors } from "@/components/WorkspaceEditorsContext";
import { Button } from "@/components/ui/button";
import { colorForUser } from "@/lib/utils";

const SAVE_DEBOUNCE_MS = 1000;
const OPEN_CANVAS_TIMEOUT_MS = 8_000;
const canvasOptions = { maxFontsToLoadBeforeRender: 0 };

type CanvasProps = {
  workspaceId: string;
  initialSnapshot: TLEditorSnapshot | TLStoreSnapshot | null;
};

const shapeUtils = [EntityTableShapeUtil];

// Our own sync server (the tldraw-sync/ Cloudflare Worker). Without it, tldraw's public demo
// server is used: fine for trying things out, but rooms there are public and get wiped.
const SYNC_URL = process.env.NEXT_PUBLIC_TLDRAW_SYNC_URL;

// Unlike useSyncDemo, useSync doesn't add tldraw's built-in shapes itself. Built once here:
// a new array on every render would make useSync rebuild the store in a loop.
const syncShapeUtils = [...defaultShapeUtils, ...shapeUtils];

type SyncOptions = { roomId: string; users?: Parameters<typeof useSyncDemo>[0]["users"] };

// Chosen once at load, so it's always the same hook. Images are stored inside the room.
const useCanvasSync = SYNC_URL
  ? ({ roomId, users }: SyncOptions) =>
      useSync({
        uri: `${SYNC_URL}/connect/${roomId}`,
        assets: inlineBase64AssetStore,
        shapeUtils: syncShapeUtils,
        bindingUtils: defaultBindingUtils,
        users,
      })
  : ({ roomId, users }: SyncOptions) => useSyncDemo({ roomId, shapeUtils, users });

// A cleaner, single-page canvas: no style panel, page menu or main menu, and a vertical toolbar
// on the left with our Add table button.
const components: TLComponents = {
  // The workspace handles failure and retry outside the tldraw container.
  ErrorFallback: ({ error }) => { throw error; },
  LoadingScreen: null,
  StylePanel: null,
  PageMenu: null,
  MainMenu: null,
  Toolbar: () => (
    <DefaultToolbar orientation="vertical">
      <AddEntityTableButton />
      <DefaultToolbarContent />
    </DefaultToolbar>
  ),
};

function fitCanvasContent(editor: Editor) {
  if (editor.getCurrentPageShapeIds().size === 0) {
    const page = editor.getPages().find((item) => editor.getPageShapeIds(item).size > 0);
    if (page) editor.setCurrentPage(page.id);
  }
  editor.zoomToFit();
}

function CanvasNotice({ message, onRetry, onViewSaved, loading }: {
  message: string;
  onRetry?: () => void;
  onViewSaved?: () => void;
  loading?: boolean;
}) {
  return (
    <div className="absolute inset-0 z-10 grid place-items-center bg-background p-4">
      <div className="grid max-w-sm gap-3 rounded-xl border border-border bg-card p-4 text-sm">
        <p role={loading ? "status" : "alert"}>{message}</p>
        {(onRetry || onViewSaved) && (
          <div className="flex flex-wrap gap-2">
            {onRetry && <Button size="sm" onClick={onRetry}>Retry canvas</Button>}
            {onViewSaved && <Button size="sm" variant="outline" onClick={onViewSaved}>View saved canvas</Button>}
          </div>
        )}
      </div>
    </div>
  );
}

export function CanvasEditor({ workspaceId, initialSnapshot }: CanvasProps) {
  const [attempt, setAttempt] = useState(0);
  const [showSaved, setShowSaved] = useState(false);
  // Keep the most recent successful save available even if the route was prefetched earlier.
  const [lastSave, setLastSave] = useState<TLEditorSnapshot | null>(null);
  const saved = lastSave ?? initialSnapshot;
  const viewSaved = saved ? () => setShowSaved(true) : undefined;

  function retry() {
    setShowSaved(false);
    setAttempt((value) => value + 1);
  }

  if (showSaved && saved) {
    return (
      <div className="relative isolate flex h-full flex-col">
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2 text-sm">
          <p>Last saved canvas · Read only</p>
          <Button size="sm" variant="outline" onClick={retry}>Reconnect live canvas</Button>
        </div>
        <div className="relative min-h-0 flex-1">
          <ErrorBoundary fallback={() => <CanvasNotice message="The saved canvas could not be displayed." onRetry={retry} />}>
            <Tldraw
              snapshot={saved}
              shapeUtils={shapeUtils}
              components={components}
              options={canvasOptions}
              onMount={(editor) => {
                editor.updateInstanceState({ isReadonly: true });
                fitCanvasContent(editor);
              }}
              colorScheme="dark"
              licenseKey={process.env.NEXT_PUBLIC_TLDRAW_LICENSE_KEY}
            />
          </ErrorBoundary>
        </div>
      </div>
    );
  }

  return (
    <div className="relative isolate h-full">
      <ErrorBoundary
        key={attempt}
        onError={(error) => console.error("Workspace canvas failed to open", error)}
        fallback={() => <CanvasNotice message="The live canvas could not be opened." onRetry={retry} onViewSaved={viewSaved} />}
      >
        <LiveCanvasEditor
          workspaceId={workspaceId}
          initialSnapshot={saved}
          onRetry={retry}
          onViewSaved={viewSaved}
          onSaved={setLastSave}
        />
      </ErrorBoundary>
    </div>
  );
}

function LiveCanvasEditor({ workspaceId, initialSnapshot, onRetry, onViewSaved, onSaved }: CanvasProps & {
  onRetry: () => void;
  onViewSaved?: () => void;
  onSaved: (snapshot: TLEditorSnapshot) => void;
}) {
  const [slow, setSlow] = useState(false);
  const [editorReady, setEditorReady] = useState(false);
  const retrySave = useRef<(() => void) | null>(null);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const { setCanvasEditor, canvasEditor, queueCanvasSave, isAgentOpen, setAgentOpen } = useWorkspaceEditors();
  useEffect(() => {
    if (editorReady) return;
    const timeout = setTimeout(() => setSlow(true), OPEN_CANVAS_TIMEOUT_MS);
    return () => clearTimeout(timeout);
  }, [editorReady]);

  const hasShapes = useValue("canvas has shapes", () => (
    !!canvasEditor?.getCurrentPageShapeIds().size
  ), [canvasEditor]);
  const showCanvasStart = useValue("show canvas start actions", () => (
    !!canvasEditor && canvasEditor.getCurrentPageShapeIds().size === 0 && canvasEditor.isIn("select.idle")
  ), [canvasEditor]);
  const { user } = useUser();

  // Gives other collaborators this user's real name/avatar on their cursor instead of "New User".
  // Memoized on primitives because useSync reconnects whenever the users object changes.
  const userId = user?.id;
  const userName = user?.fullName ?? user?.username ?? "Anonymous";
  const userImageUrl = user?.imageUrl ?? "";
  const users = useMemo(() => {
    if (!userId) return undefined;
    return {
      currentUser: atom(
        "currentUser",
        UserRecordType.create({
          id: createUserId(userId),
          name: userName,
          color: colorForUser(userId),
          imageUrl: userImageUrl,
        })
      ),
    };
  }, [userId, userName, userImageUrl]);

  // The editor's own identity (people menu, your own cursor) is separate from what gets synced —
  // pin its name/color to Clerk too, keeping every other preference from tldraw's local storage.
  const currentUser = useMemo(() => {
    if (!userId) return undefined;
    return createTLCurrentUser({
      userPreferences: computed("clerkUserPreferences", () => ({
        ...getUserPreferences(),
        id: userId,
        name: userName,
        color: colorForUser(userId),
      })),
    });
  }, [userId, userName]);

  // The Postgres autosave below also re-seeds a room that starts empty.
  const store = useCanvasSync({ roomId: `outpost-${workspaceId}`, users });

  const handleMount = (editor: Editor) => {
    // Restore only document records and only when no page in the synced room has shapes.
    // Saved zoom, selection and tool state belong to the old viewport.
    if (initialSnapshot && !editor.store.query.records("shape").get().length) {
      const document = "store" in initialSnapshot ? initialSnapshot : initialSnapshot.document;
      editor.loadSnapshot({ document });
    }
    fitCanvasContent(editor);
    setCanvasEditor(editor);
    setEditorReady(true);

    let saveTimeout: ReturnType<typeof setTimeout> | undefined;
    let revision = 0;
    let active = true;

    const flushSave = async () => {
      clearTimeout(saveTimeout);
      saveTimeout = undefined;
      const savingRevision = revision;

      if (active) setSaveStatus("saving");

      try {
        const snapshot = JSON.parse(JSON.stringify(editor.getSnapshot())) as TLEditorSnapshot;
        await queueCanvasSave(() => saveCanvasContent(workspaceId, snapshot as unknown as Prisma.InputJsonValue));
        onSaved(snapshot);

        if (active && revision === savingRevision) setSaveStatus("saved");
      } catch {
        if (active && revision === savingRevision) {
          setSaveStatus("failed");
        } else if (!active && revision === savingRevision) {
          toast.error("The last canvas changes could not be saved.");
        }
      }
    };

    retrySave.current = () => void flushSave();

    const stopSaving = editor.store.listen(
      () => {
        revision += 1;
        setSaveStatus("saving");
        clearTimeout(saveTimeout);
        saveTimeout = setTimeout(() => void flushSave(), SAVE_DEBOUNCE_MS);
      },
      { source: "user", scope: "document" }
    );

    // Arrows drawn onto an ERD table snap to the nearest row (see snapArrowToRow.ts).
    const stopSnapping = editor.store.listen(
      (entry) => {
        for (const record of Object.values(entry.changes.added)) {
          if (record.typeName === "binding" && record.type === "arrow") {
            snapArrowBindingToRow(editor, record);
          }
        }
      },
      { source: "user", scope: "all" }
    );

    // Flush any pending debounced save and clear the ref on unmount so nothing keeps a disposed editor.
    return () => {
      active = false;
      retrySave.current = null;
      stopSaving();
      stopSnapping();
      if (saveTimeout !== undefined) void flushSave();
      setEditorReady(false);
      setCanvasEditor(null);
    };
  };

  return (
    // isolate keeps tldraw's high z-index layers inside the canvas, so dialogs render above them.
    // The toolbar moves up into the space left by the hidden page menu (! beats tldraw.css).
    <div className="relative isolate h-full [&_.tlui-main-toolbar--vertical]:top-4!">
      <Tldraw
        className="isolate"
        store={store}
        user={currentUser}
        onMount={handleMount}
        components={components}
        options={canvasOptions}
        colorScheme="dark"
        shapeUtils={shapeUtils}
        licenseKey={process.env.NEXT_PUBLIC_TLDRAW_LICENSE_KEY}
      />
      {!editorReady && (
        <CanvasNotice
          message={slow ? "The live canvas is taking longer than expected to open." : "Opening canvas…"}
          onRetry={slow ? onRetry : undefined}
          onViewSaved={slow ? onViewSaved : undefined}
          loading
        />
      )}
      {editorReady && hasShapes && canvasEditor && (
        <Button size="sm" variant="secondary" className="absolute top-3 right-3 z-10"
          onClick={() => fitCanvasContent(canvasEditor)}>
          Fit diagram
        </Button>
      )}
      {editorReady && saveStatus !== "idle" && (
        <div className="absolute right-3 bottom-3 flex items-center gap-2 rounded-md border border-white/10 bg-card px-3 py-2 text-xs shadow-sm">
          <span role="status">
            {saveStatus === "saving" && "Saving canvas…"}
            {saveStatus === "saved" && "Canvas saved"}
            {saveStatus === "failed" && "Canvas save failed"}
          </span>
          {saveStatus === "failed" && (
            <button
              type="button"
              className="font-medium text-primary underline"
              onClick={() => retrySave.current?.()}
            >
              Retry save
            </button>
          )}
        </div>
      )}
      {showCanvasStart && canvasEditor && !isAgentOpen && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center py-4 pr-3 pl-14">
          <section aria-labelledby="canvas-start-heading"
            className="w-full max-w-sm rounded-xl border border-white/10 bg-card/95 p-3 shadow-lg sm:p-5">
            <h2 id="canvas-start-heading" className="text-sm font-semibold">Start your diagram</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Ask the agent for a draft or add the first shape yourself.
            </p>
            <div className="pointer-events-auto mt-4 flex flex-wrap gap-2">
              <Button size="sm" onClick={() => setAgentOpen(true)}>Draft with agent</Button>
              <Button size="sm" variant="outline" onClick={() => { canvasEditor.setCurrentTool("geo"); canvasEditor.focus(); }}>
                Draw a shape
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  const center = canvasEditor.getViewportScreenCenter();
                  const pagePoint = canvasEditor.screenToPage(center);
                  canvasEditor.createShape({
                    type: "entity-table",
                    x: pagePoint.x - 110,
                    y: pagePoint.y - 60,
                  });
                  canvasEditor.focus();
                }}
              >
                Add an ERD table
              </Button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
