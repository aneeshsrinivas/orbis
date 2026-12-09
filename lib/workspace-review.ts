import "server-only";

import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/lib/generated/prisma/client";

export async function lockReviewWorkspace(tx: Prisma.TransactionClient, workspaceId: string) {
  const [row] = await tx.$queryRaw<{ status: string }[]>`
    SELECT "status" FROM "Workspace" WHERE "id" = ${workspaceId} FOR UPDATE
  `;
  if (!row) throw new Error("Workspace not found");
  return row.status;
}

export async function readReviewRevision(workspaceId: string) {
  return (await prisma.workspace.findUnique({
    where: { id: workspaceId }, select: { reviewRevision: true },
  }))?.reviewRevision;
}

export async function readWorkspaceReview(workspaceId: string) {
  const [workspace, threads, events, openCount] = await prisma.$transaction([
    prisma.workspace.findUniqueOrThrow({ where: { id: workspaceId }, select: { reviewRevision: true, status: true } }),
    prisma.reviewThread.findMany({
      where: { workspaceId },
      orderBy: [{ resolvedAt: { sort: "asc", nulls: "first" } }, { createdAt: "desc" }, { id: "desc" }],
      select: {
        id: true, shapeId: true, shapeLabel: true, resolvedAt: true,
        resolvedBy: { select: { name: true } },
        comments: {
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          select: { id: true, body: true, createdAt: true, author: { select: { name: true } } },
        },
      },
    }),
    prisma.workspaceEvent.findMany({
      where: { workspaceId },
      take: 25,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: { id: true, kind: true, status: true, shapeLabel: true, createdAt: true, actor: { select: { name: true } } },
    }),
    prisma.reviewThread.count({ where: { workspaceId, resolvedAt: null } }),
  ], { isolationLevel: "RepeatableRead" });

  return {
    revision: workspace.reviewRevision,
    status: workspace.status,
    openCount,
    threads: threads.map((thread) => ({
      ...thread,
      resolvedAt: thread.resolvedAt?.toISOString() ?? null,
      comments: thread.comments.map((comment) => ({ ...comment, createdAt: comment.createdAt.toISOString() })),
    })),
    events: events.map((event) => ({ ...event, createdAt: event.createdAt.toISOString() })),
  };
}

export type WorkspaceReviewSnapshot = Awaited<ReturnType<typeof readWorkspaceReview>>;
