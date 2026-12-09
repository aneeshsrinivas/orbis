import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Block } from "@blocknote/core";
import type { TLEditorSnapshot } from "tldraw";
import { prisma } from "@/lib/prisma";
import { canAccessWorkspace } from "@/lib/workspace-access";
import { Button } from "@/components/ui/button";
import { EditableWorkspaceName } from "./_components/EditableWorkspaceName";
import { DocEditor } from "@/components/DocEditorLoader";
import { CanvasEditor } from "./_components/CanvasEditor";
import { AgentToggleButton } from "./_components/AgentToggleButton";
import { WorkspaceReview } from "./_components/WorkspaceReview";
import { ShareDialog } from "./_components/ShareDialog";
import { getEntitlements, workspaceOwnerId, workspaceOwnerSelect } from "@/lib/billing";
import { PlanButton } from "@/components/PlanButton";
import { WorkspaceEditorsProvider } from "@/components/WorkspaceEditorsContext";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";

type ViewMode = "doc" | "canvas" | "both";

function parseViewMode(value: string | string[] | undefined): ViewMode {
  return value === "doc" || value === "canvas" ? value : "both";
}

export default async function WorkspacePage({
  params,
  searchParams,
}: PageProps<"/workspace/[id]">) {
  const { id } = await params;
  const { view: viewParam, prompt, from } = await searchParams;
  const view = parseViewMode(viewParam);
  const fromBoard = from === "board";

  function workspaceViewHref(mode: ViewMode) {
    const query = new URLSearchParams();
    if (mode !== "both") query.set("view", mode);
    if (fromBoard) query.set("from", "board");
    return query.size ? `/workspace/${id}?${query}` : `/workspace/${id}`;
  }

  // 404 rather than 403 so outsiders can't tell whether a workspace id exists.
  if (!(await canAccessWorkspace(id))) notFound();

  const workspace = await prisma.workspace.findUnique({
    where: { id },
    select: {
      name: true,
      shareToken: true,
      ...workspaceOwnerSelect,
      doc: { select: { content: true, yjsState: true } },
      canvas: { select: { content: true } },
    },
  });
  if (!workspace) notFound();
  const entitlements = await getEntitlements(workspaceOwnerId(workspace));

  const showDoc = view === "doc" || view === "both";
  const showCanvas = view === "canvas" || view === "both";

  return (
    // Lets header UI (agent panel, Share dialog) reach the live doc and canvas editors.
    <WorkspaceEditorsProvider>
      <div className="flex h-dvh flex-col overflow-hidden">
        {/* Logo (back to dashboard) and name left, view switcher centered, actions right. */}
        <header className="grid h-24 shrink-0 grid-cols-[minmax(0,1fr)_auto] grid-rows-2 items-center gap-x-2 border-b border-white/6 bg-background px-3 md:h-14 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:grid-rows-1 md:px-4">
          <div className="flex min-w-0 items-center gap-1.5 md:gap-3">
            <Link
              href={fromBoard ? "/workspaces" : "/dashboard"}
              className="flex size-8 shrink-0 items-center justify-center rounded-md transition-opacity hover:opacity-80"
            >
              <Image
                src="/brand/orbis-mark.png"
                alt={fromBoard ? "Back to workspaces" : "Back to dashboard"}
                width={24}
                height={24}
                className="size-6"
              />
            </Link>
            <EditableWorkspaceName workspaceId={id} initialName={workspace.name} />
          </div>

          <div role="group" aria-label="Workspace view" className="col-span-2 row-start-2 flex justify-self-center items-center gap-1 rounded-lg border border-white/10 bg-white/3 p-1 md:col-span-1 md:row-start-1">
            {(["doc", "both", "canvas"] as const).map((mode) => (
              <Button
                key={mode}
                asChild
                variant={view === mode ? "secondary" : "ghost"}
                size="sm"
                className="capitalize"
              >
                <Link aria-current={view === mode ? "page" : undefined} href={workspaceViewHref(mode)}>
                  {mode === "doc" ? "Document" : mode}
                </Link>
              </Button>
            ))}
          </div>

          <div className="col-start-2 row-start-1 flex items-center justify-end gap-1.5 md:col-start-3 md:gap-2">
            <div className="hidden xl:block"><PlanButton upgradeOnlyWhenOut /></div>
            <ShareDialog
              workspaceId={id}
              workspaceName={workspace.name}
              initialShareToken={workspace.shareToken}
              canShare={entitlements.publicSharing}
              canExportPdf={entitlements.pdfExport}
            />
            <WorkspaceReview key={id} workspaceId={id} />
            <AgentToggleButton workspaceId={id} initialPrompt={typeof prompt === "string" ? prompt : undefined} />
          </div>
        </header>

        {/* key gives each view a fresh panel group, so an old layout isn't applied to new panels */}
        <ResizablePanelGroup key={view} orientation="horizontal" className="flex-1">
          {showDoc && (
            <ResizablePanel defaultSize={35} minSize={20}>
              <DocEditor
                key={id}
                workspaceId={id}
                initialContent={workspace.doc?.content as Block[] | null}
                initialState={
                  workspace.doc?.yjsState ? Buffer.from(workspace.doc.yjsState).toString("base64") : null
                }
              />
            </ResizablePanel>
          )}
          {showDoc && showCanvas && <ResizableHandle withHandle />}
          {showCanvas && (
            <ResizablePanel defaultSize={75} minSize={20}>
              <CanvasEditor
                workspaceId={id}
                initialSnapshot={workspace.canvas?.content as TLEditorSnapshot | null}
              />
            </ResizablePanel>
          )}
        </ResizablePanelGroup>
      </div>
    </WorkspaceEditorsProvider>
  );
}
