"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { DragDropContext, Draggable, Droppable, type DropResult } from "@hello-pangea/dnd";
import { deleteWorkspace, moveWorkspace } from "@/actions/workspace";
import { useFetch } from "@/hooks/use-fetch";
import type { WorkspaceStatus } from "@/lib/generated/prisma/enums";
import { WORKSPACE_STATUSES } from "@/lib/workspace-status";
import { WorkspaceDialog } from "@/components/WorkspaceDialog";
import { WorkspaceCard, type WorkspaceCardData } from "@/components/WorkspaceCard";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type BoardWorkspace = WorkspaceCardData & { position: number; creatorId: string; _count: { reviewThreads: number } };

const emptyColumnMessages: Record<WorkspaceStatus, string> = {
  PLANNING: "New workspaces start here.",
  IN_PROGRESS: "Move a workspace here when work starts.",
  IN_REVIEW: "Move a workspace here when it’s ready for feedback.",
  DONE: "Move completed workspaces here.",
};

function columnItems(workspaces: BoardWorkspace[], status: WorkspaceStatus) {
  return workspaces.filter((w) => w.status === status).sort((a, b) => a.position - b.position);
}

// Midpoint between the new neighbors, so only the dropped card needs saving.
function positionBetween(before?: BoardWorkspace, after?: BoardWorkspace) {
  if (before && after) return (before.position + after.position) / 2;
  if (before) return before.position + 1;
  if (after) return after.position - 1;
  return 0;
}

export function WorkspaceBoard({ workspaces, currentUserId }: { workspaces: BoardWorkspace[]; currentUserId: string }) {
  const router = useRouter();
  const changing = useRef(false);
  const dragging = useRef(false);
  const [query, setQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [mine, setMine] = useState(false);
  const search = query.trim().toLowerCase();
  const filtering = !!(search || filterStatus || mine);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible" && !changing.current && !dragging.current) router.refresh();
    };
    const interval = window.setInterval(refresh, 10_000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
    };
  }, [router]);

  const [items, setItems] = useState(workspaces);

  // Re-sync when the server sends a fresh list (e.g. after creating a workspace).
  const [prevWorkspaces, setPrevWorkspaces] = useState(workspaces);
  if (workspaces !== prevWorkspaces) {
    setPrevWorkspaces(workspaces);
    setItems(workspaces);
  }

  // `selected` outlives the open flag, so dialog text doesn't blank out during the close animation.
  const [selected, setSelected] = useState<BoardWorkspace | null>(null);
  const [openDialog, setOpenDialog] = useState<"edit" | "delete" | null>(null);
  const { fn: deleteWorkspaceFn, loading: isDeleting } = useFetch(deleteWorkspace);

  const openFor = (workspace: BoardWorkspace, dialog: "edit" | "delete") => {
    setSelected(workspace);
    setOpenDialog(dialog);
  };

  const handleDelete = async (e: React.MouseEvent) => {
    // Keep the dialog open until the delete finishes (AlertDialogAction closes it by default).
    e.preventDefault();
    if (!selected) return;
    await deleteWorkspaceFn(selected.id);
    setOpenDialog(null);
  };

  const visible = items.filter((item) =>
    (!filterStatus || item.status === filterStatus) &&
    (!mine || item.creatorId === currentUserId) &&
    (!search || item.name.toLowerCase().includes(search) || item.description?.toLowerCase().includes(search))
  );

  const moveCard = async (id: string, status: WorkspaceStatus, index: number) => {
    if (changing.current) return;
    changing.current = true;
    const target = columnItems(items, status).filter((item) => item.id !== id);
    const position = positionBetween(target[index - 1], target[index]);
    const previous = items;
    setItems(items.map((item) => item.id === id ? { ...item, status, position } : item));

    try {
      const result = await moveWorkspace(id, status, position);
      if ("error" in result) {
        setItems(previous);
        toast.error(result.error);
      }
    } catch {
      setItems(previous);
      toast.error("Couldn't move workspace");
    } finally {
      changing.current = false;
      router.refresh();
    }
  };

  const handleDragEnd = ({ draggableId, source, destination }: DropResult) => {
    dragging.current = false;
    if (!destination || filtering) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index) return;
    void moveCard(draggableId, destination.droppableId as WorkspaceStatus, destination.index);
  };

  const visibleStatuses = filterStatus
    ? WORKSPACE_STATUSES.filter((column) => column.status === filterStatus)
    : WORKSPACE_STATUSES;

  return (
    <DragDropContext onDragStart={() => { dragging.current = true; }} onDragEnd={handleDragEnd}>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="grid min-w-44 gap-1 text-sm">
          Search workspaces
          <input className="rounded-md border border-input bg-background px-3 py-2" type="search"
            value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name or description" />
        </label>
        <label className="grid gap-1 text-sm">
          Status
          <select className="rounded-md border border-input bg-background px-3 py-2" value={filterStatus}
            onChange={(event) => setFilterStatus(event.target.value)}>
            <option value="">All statuses</option>
            {WORKSPACE_STATUSES.map((column) => <option key={column.status} value={column.status}>{column.title}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2 py-2 text-sm">
          <input type="checkbox" checked={mine} onChange={(event) => setMine(event.target.checked)} />
          Created by me
        </label>
        {filtering && <Button size="sm" variant="ghost" onClick={() => { setQuery(""); setFilterStatus(""); setMine(false); }}>Clear filters</Button>}
      </div>
      {filtering && <p role="status" className="mb-4 text-sm text-muted-foreground">
        {visible.length === 0 ? "No matching workspaces." : `${visible.length} matching · Use the card menu to move a workspace while filters are active.`}
      </p>}
      {(!filtering || visible.length > 0) && (
      <div className={filterStatus ? "grid max-w-lg gap-4" : "grid items-start gap-4 md:grid-cols-2 xl:grid-cols-4 xl:items-stretch"}>
        {visibleStatuses.map((column) => {
          const columnWorkspaces = columnItems(visible, column.status);
          return (
            <div key={column.status} className="flex min-w-0 flex-col rounded-lg bg-white/3">
              <h2 className="flex items-center gap-2 px-3 pt-3 pb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {column.title}
                <span className="font-normal tabular-nums">{columnWorkspaces.length}</span>
              </h2>
              <Droppable droppableId={column.status}>
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={`flex min-h-20 flex-1 flex-col gap-1.5 rounded-b-lg p-2 transition-colors ${
                      snapshot.isDraggingOver ? "bg-primary/5" : ""
                    }`}
                  >
                    {columnWorkspaces.length === 0 && (
                      <p className="pointer-events-none rounded-md border border-dashed border-white/12 px-3 py-4 text-sm leading-relaxed text-muted-foreground">
                        {snapshot.isDraggingOver ? "Drop workspace here" : emptyColumnMessages[column.status]}
                      </p>
                    )}
                    {columnWorkspaces.map((workspace, index) => (
                      <Draggable key={workspace.id} draggableId={workspace.id} index={index} isDragDisabled={filtering}>
                        {(provided, snapshot) => (
                          <div ref={provided.innerRef} {...provided.draggableProps} {...provided.dragHandleProps}>
                            <WorkspaceCard
                              workspace={workspace}
                              fromBoard
                              openReviewCount={workspace._count.reviewThreads}
                              highlighted={snapshot.isDragging}
                              actions={
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      aria-label="Workspace options"
                                      className="absolute top-2 right-2 size-7 opacity-70 transition-opacity hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100"
                                    >
                                      <MoreHorizontal className="size-4" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    <DropdownMenuItem onSelect={() => openFor(workspace, "edit")}>
                                      <Pencil className="size-4" />
                                      Edit
                                    </DropdownMenuItem>
                                    {WORKSPACE_STATUSES.filter((col) => col.status !== workspace.status).map((col) => (
                                      <DropdownMenuItem
                                        key={col.status}
                                        onSelect={() => void moveCard(workspace.id, col.status, 0)}
                                      >
                                        Move to {col.title}
                                      </DropdownMenuItem>
                                    ))}
                                    <DropdownMenuItem variant="destructive" onSelect={() => openFor(workspace, "delete")}>
                                      <Trash2 className="size-4" />
                                      Delete
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              }
                            />
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            </div>
          );
        })}
      </div>
      )}

      {selected && (
        <WorkspaceDialog
          workspace={selected}
          open={openDialog === "edit"}
          onOpenChange={(open) => !open && setOpenDialog(null)}
        />
      )}

      <AlertDialog open={openDialog === "delete"} onOpenChange={(open) => !open && setOpenDialog(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete &ldquo;{selected?.name}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes the workspace, including its doc and canvas. It can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={handleDelete} disabled={!!isDeleting}>
              {isDeleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DragDropContext>
  );
}
