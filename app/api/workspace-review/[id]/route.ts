import { setTimeout as delay } from "node:timers/promises";
import { canAccessWorkspace } from "@/lib/workspace-access";
import { readReviewRevision, readWorkspaceReview } from "@/lib/workspace-review";

export const maxDuration = 30;

export async function GET(request: Request, { params }: RouteContext<"/api/workspace-review/[id]">) {
  const { id } = await params;
  if (!(await canAccessWorkspace(id))) return new Response(null, { status: 404 });

  const connection = new AbortController();
  const signal = AbortSignal.any([request.signal, connection.signal]);
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let lastRevision = -1;
      const until = Date.now() + 22_000;

      try {
        while (!signal.aborted && Date.now() < until) {
          const revision = await readReviewRevision(id);
          if (revision === undefined || signal.aborted) break;
          if (revision !== lastRevision) {
            const current = await readWorkspaceReview(id);
            if (signal.aborted) break;
            controller.enqueue(encoder.encode(`data: ${JSON.stringify(current)}\n\n`));
            lastRevision = current.revision;
          }
          await delay(3000, undefined, { signal });
        }
      } catch (error) {
        if (!signal.aborted) console.error("Workspace review stream failed", error);
      } finally {
        if (!connection.signal.aborted) controller.close();
      }
    },
    cancel() {
      connection.abort();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
