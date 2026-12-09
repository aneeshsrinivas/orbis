"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { MessageSquare, X } from "lucide-react";
import { renderPlaintextFromRichText, useValue, type Editor, type TLShape, type TLShapeId } from "tldraw";
import { Button } from "@/components/ui/button";
import { useWorkspaceEditors } from "@/components/WorkspaceEditorsContext";
import { addShapeReview, replyToShapeReview, setShapeReviewResolved } from "@/actions/review";
import { requestWorkspaceReview } from "@/actions/workspace";
import { statusTitle } from "@/lib/workspace-status";
import type { WorkspaceReviewSnapshot } from "@/lib/workspace-review";

type Thread = WorkspaceReviewSnapshot["threads"][number];
type MutationResult = { error?: string; snapshot?: WorkspaceReviewSnapshot };

function shapeName(editor: Editor, shape: TLShape): string {
  const props = shape.props;
  const text = "richText" in props ? renderPlaintextFromRichText(editor, props.richText) : "";
  const title = "tableName" in props && typeof props.tableName === "string" ? props.tableName : "";
  return (text || title || shape.type).trim().slice(0, 120) || "Shape";
}

function ReviewTime({ value }: { value: string }) {
  return <time dateTime={value} suppressHydrationWarning>{new Date(value).toLocaleString()}</time>;
}

export function WorkspaceReview({ workspaceId, initialStatus, initialOpenCount, initialRevision }: {
  workspaceId: string;
  initialStatus: WorkspaceReviewSnapshot["status"];
  initialOpenCount: number;
  initialRevision: number;
}) {
  const [open, setOpen] = useState(false);
  const [lastSnapshot, setSnapshot] = useState<WorkspaceReviewSnapshot>();
  const [connected, setConnected] = useState(false);
  const [connectionFailed, setConnectionFailed] = useState(false);
  const [activeId, setActiveId] = useState<string>();
  const [body, setBody] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const closeButton = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const router = useRouter();
  const { canvasEditor } = useWorkspaceEditors();

  const selectedShape = useValue("selected review shape", () => {
    const shapes = canvasEditor?.getSelectedShapes();
    return shapes?.length === 1 ? shapes[0] : undefined;
  }, [canvasEditor]);
  const snapshot = lastSnapshot && lastSnapshot.revision >= initialRevision ? lastSnapshot : undefined;
  const status = snapshot?.status ?? initialStatus;
  const openCount = snapshot?.openCount ?? initialOpenCount;

  const activeThread = snapshot?.threads.find((thread) => thread.id === activeId);
  const selectedThread = snapshot?.threads.find((thread) => thread.shapeId === selectedShape?.id);
  const thread = activeThread ?? selectedThread;
  const shapeExists = useValue("review anchor exists", () => {
    return !!(thread && canvasEditor?.getShape(thread.shapeId as TLShapeId));
  }, [canvasEditor, thread?.shapeId]);

  useEffect(() => {
    if (!open) return;
    const source = new EventSource(`/api/workspace-review/${encodeURIComponent(workspaceId)}`);
    source.onmessage = (message) => {
      setConnected(true);
      setConnectionFailed(false);
      const next = JSON.parse(message.data) as WorkspaceReviewSnapshot;
      setSnapshot((previous) => !previous || next.revision >= previous.revision ? next : previous);
    };
    source.onerror = () => {
      setConnected(false);
      setConnectionFailed(true);
    };
    closeButton.current?.focus();
    return () => source.close();
  }, [open, workspaceId]);

  function close() {
    setOpen(false);
    setConnected(false);
    setConnectionFailed(false);
    trigger.current?.focus();
  }

  async function mutate(action: () => Promise<MutationResult>, update?: () => void) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setNotice("");
    try {
      const result = await action();
      const next = result.snapshot;
      if (next) setSnapshot((previous) => !previous || next.revision >= previous.revision ? next : previous);
      if (result.error) setNotice(result.error);
      else update?.();
    } catch {
      setNotice("The change could not be confirmed. Check the thread before trying again.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function submitComment() {
    if (!body.trim()) return;
    if (thread) {
      void mutate(() => replyToShapeReview(workspaceId, thread.id, body), () => setBody(""));
    } else if (selectedShape && canvasEditor) {
      void mutate(async () => {
        const result = await addShapeReview(workspaceId, selectedShape.id, shapeName(canvasEditor, selectedShape), body);
        if ("snapshot" in result) setActiveId(result.threadId);
        return "exists" in result && result.exists
          ? { ...result, error: "A thread already exists for this shape. Your draft is ready to post as a reply." }
          : result;
      }, () => setBody(""));
    }
  }

  function showOnCanvas(reviewThread: Thread) {
    if (!canvasEditor) return;
    const shapeId = reviewThread.shapeId as TLShapeId;
    if (!canvasEditor.getShape(shapeId)) return;
    canvasEditor.select(shapeId);
    canvasEditor.zoomToSelection();
    close();
  }

  return (
    <>
      <Button ref={trigger} variant="outline" size="sm" aria-expanded={open} aria-controls={open ? "workspace-review" : undefined}
        onClick={() => open ? close() : setOpen(true)}>
        <MessageSquare className="size-4" aria-hidden="true" />
        Review
        {openCount > 0 && <span className="rounded bg-primary/15 px-1.5 text-xs text-primary">
          <span className="sr-only">Open threads </span>{openCount}
        </span>}
      </Button>

      {open && (
        <aside id="workspace-review" aria-labelledby="workspace-review-heading"
          className="fixed inset-x-0 top-[var(--workspace-header-height)] bottom-0 z-40 flex flex-col overflow-y-auto border-l border-white/10 bg-card shadow-xl lg:inset-x-auto lg:right-0 lg:w-96"
          onKeyDown={(event) => { if (event.key === "Escape") close(); }}>
          <header className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
            <div>
              <h2 id="workspace-review-heading" className="font-semibold">Workspace review</h2>
              <p className="text-xs text-muted-foreground" role="status">
                {statusTitle(status)} · {openCount} open · {connected ? "Live updates" : connectionFailed ? "Reconnecting…" : "Connecting…"}
              </p>
            </div>
            <Button ref={closeButton} variant="ghost" size="icon" aria-label="Close review" onClick={close}>
              <X className="size-4" aria-hidden="true" />
            </Button>
          </header>

          <div className="grid gap-5 p-4 text-sm">
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" disabled={busy || status === "IN_REVIEW"} onClick={() => void mutate(
                () => requestWorkspaceReview(workspaceId),
                () => { setNotice("Workspace is in review."); router.refresh(); },
              )}>{status === "IN_REVIEW" ? "Review requested" : "Request review"}</Button>
              {activeId && <Button size="sm" variant="ghost" onClick={() => { setActiveId(undefined); setBody(""); }}>
                Use selected shape
              </Button>}
            </div>

            {snapshot && (
              <section aria-labelledby="review-threads">
                <h3 id="review-threads" className="font-medium">Shape threads</h3>
                <ul className="mt-2 space-y-1">
                  {snapshot.threads.map((item) => (
                    <li key={item.id}>
                      <button type="button" aria-pressed={thread?.id === item.id}
                        className="flex w-full items-center justify-between gap-2 rounded-md border border-white/10 px-3 py-2 text-left hover:bg-accent"
                        onClick={() => { setActiveId(item.id); setBody(""); setNotice(""); }}>
                        <span className="min-w-0 truncate">{item.shapeLabel}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">{item.resolvedAt ? "Resolved" : "Open"}</span>
                      </button>
                    </li>
                  ))}
                </ul>
                {!snapshot.threads.length && <p className="mt-2 text-muted-foreground">No feedback yet.</p>}
              </section>
            )}

            <section aria-labelledby="selected-review">
              <h3 id="selected-review" className="break-words font-medium">
                {thread?.shapeLabel ?? (selectedShape && canvasEditor ? shapeName(canvasEditor, selectedShape) : "Add feedback to a shape")}
              </h3>
              {thread && (
                <>
                  {canvasEditor && !shapeExists && <p className="mt-2 text-muted-foreground">This shape is no longer on the canvas.</p>}
                  {!canvasEditor && <p className="mt-2 text-muted-foreground">Open Canvas or Both to locate the shape.</p>}
                  <div className="my-2 flex flex-wrap gap-2">
                    {shapeExists && <Button size="sm" variant="outline" onClick={() => showOnCanvas(thread)}>Show on canvas</Button>}
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => void mutate(
                      () => setShapeReviewResolved(workspaceId, thread.id, !thread.resolvedAt),
                    )}>{thread.resolvedAt ? "Reopen" : "Resolve"}</Button>
                  </div>
                  {thread.resolvedAt && <p className="mb-2 text-xs text-muted-foreground">
                    Resolved by {thread.resolvedBy?.name ?? "a workspace member"} · <ReviewTime value={thread.resolvedAt} />
                  </p>}
                  <ol className="space-y-2">
                    {thread.comments.map((comment) => (
                      <li key={comment.id} className="rounded-md border border-white/10 p-3">
                        <p className="text-xs text-muted-foreground">
                          {comment.author?.name ?? "Workspace member"} · <ReviewTime value={comment.createdAt} />
                        </p>
                        <p className="mt-1 whitespace-pre-wrap break-words">{comment.body}</p>
                      </li>
                    ))}
                  </ol>
                </>
              )}

              {!thread && !selectedShape && <p className="mt-2 text-muted-foreground">
                {canvasEditor ? "Select one shape on the canvas to leave feedback." : "Open Canvas or Both to add feedback to a shape."}
              </p>}
              {(thread ? !thread.resolvedAt : selectedShape) && (
                <form className="mt-3 space-y-2" onSubmit={(event) => { event.preventDefault(); submitComment(); }}>
                  <label htmlFor="review-comment" className="block text-xs font-medium">{thread ? "Reply" : "Comment"}</label>
                  <textarea id="review-comment" value={body} onChange={(event) => setBody(event.target.value)}
                    className="min-h-20 w-full rounded-md border border-input bg-background px-3 py-2" maxLength={2000} required />
                  <Button type="submit" size="sm" disabled={busy || !body.trim()}>{thread ? "Post reply" : "Add comment"}</Button>
                </form>
              )}
              {notice && <p role="status" className="mt-3 text-sm text-muted-foreground">{notice}</p>}
            </section>

            {snapshot && (
              <section aria-labelledby="review-activity">
                <h3 id="review-activity" className="font-medium">Recent activity</h3>
                <ol className="mt-2 grid gap-2 text-xs text-muted-foreground">
                  {snapshot.events.map((event) => (
                    <li key={event.id}>
                      <span className="text-foreground">{event.actor?.name ?? "Workspace member"}</span>{" "}
                      {event.kind === "REVIEW_REQUESTED" ? "requested review"
                        : event.kind === "STATUS_CHANGED" && event.status ? `moved the workspace to ${statusTitle(event.status)}`
                        : `${event.kind === "THREAD_RESOLVED" ? "resolved" : "reopened"} feedback on ${event.shapeLabel ?? "a shape"}`}
                      {" · "}<ReviewTime value={event.createdAt} />
                    </li>
                  ))}
                </ol>
                {!snapshot.events.length && <p className="mt-2 text-muted-foreground">No review or status changes yet.</p>}
              </section>
            )}
          </div>
        </aside>
      )}
    </>
  );
}
