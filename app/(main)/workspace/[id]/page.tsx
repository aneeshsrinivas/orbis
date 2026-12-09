import Link from "next/link";
import { ArrowLeft } from "lucide-react";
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
      status: true,
      reviewRevision: true,
      _count: { select: { reviewThreads: { where: { resolvedAt: null } } } },
      shareToken: true,
      ...workspaceOwnerSelect,
      doc: { select: { content: true, yjsState: true } },
      canvas: { select: { content: true } },
    },
  });
  if (!workspace) notFound();
  const entitlements = await getEntitlements(workspaceOwnerId(workspace));

  const initialPrompt = typeof prompt === "string" ? prompt : undefined;
  const showDoc = view === "doc" || view === "both";
  const showCanvas = view === "canvas" || view === "both";

  return (
    // Lets header UI (agent panel, Share dialog) reach the live doc and canvas editors.
    <WorkspaceEditorsProvider key={id} initiallyOpenAgent={!!initialPrompt}>
      <div className="flex h-dvh flex-col overflow-hidden [--workspace-header-height:9rem] lg:[--workspace-header-height:3.5rem]">
        <header className="grid h-[var(--workspace-header-height)] shrink-0 grid-cols-[minmax(0,1fr)] grid-rows-3 items-center gap-x-3 border-b border-white/6 bg-background px-3 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:grid-rows-1 lg:px-4">
          <div className="col-start-1 row-start-1 flex min-w-0 items-center gap-2">
            <Button asChild size="sm" variant="ghost" className="text-muted-foreground hover:text-foreground">
              <Link
                href={fromBoard ? "/workspaces" : "/dashboard"}
                aria-label={fromBoard ? "Back to workspaces" : "Back to dashboard"}
              >
                <ArrowLeft aria-hidden="true" />
                {fromBoard ? "Workspaces" : "Dashboard"}
              </Link>
            </Button>
            <span aria-hidden="true" className="h-4 w-px shrink-0 bg-border" />
            <EditableWorkspaceName workspaceId={id} initialName={workspace.name} />
          </div>

          <div role="group" aria-label="Workspace view" className="col-start-1 row-start-2 flex items-center gap-1 justify-self-center rounded-lg border border-white/10 bg-white/3 p-1 lg:col-start-2 lg:row-start-1">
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

          <div className="col-start-1 row-start-3 flex items-center justify-center gap-1.5 lg:col-start-3 lg:row-start-1 lg:justify-end lg:gap-2">
            <div className="hidden 2xl:block"><PlanButton upgradeOnlyWhenOut /></div>
            <ShareDialog
              workspaceId={id}
              workspaceName={workspace.name}
              initialShareToken={workspace.shareToken}
              canShare={entitlements.publicSharing}
              canExportPdf={entitlements.pdfExport}
            />
            <WorkspaceReview
              workspaceId={id}
              initialStatus={workspace.status}
              initialRevision={workspace.reviewRevision}
              initialOpenCount={workspace._count.reviewThreads}
            />
            <AgentToggleButton workspaceId={id} initialPrompt={initialPrompt} />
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
