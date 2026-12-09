"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { checkUser } from "@/actions/check-user";
import { canAccessWorkspace } from "@/lib/workspace-access";
import { lockReviewWorkspace, readWorkspaceReview } from "@/lib/workspace-review";
import { prisma } from "@/lib/prisma";

const commentBody = z.string().trim().min(1).max(2_000);
const shapeKey = z.string().min(7).max(160).startsWith("shape:");
const shapeTitle = z.string().trim().min(1).max(120);
const threadKey = z.string().min(1).max(128);

async function requireReviewer(workspaceId: string) {
  if (!(await canAccessWorkspace(workspaceId))) throw new Error("Workspace not found");
  const user = await checkUser();
  if (!user) throw new Error("Workspace not found");
  return user;
}

export async function addShapeReview(workspaceId: string, shapeId: string, label: string, input: string) {
  const user = await requireReviewer(workspaceId);
  const body = commentBody.parse(input);
  const shape = shapeKey.parse(shapeId);
  const shapeLabel = shapeTitle.parse(label);

  const result = await prisma.$transaction(async (tx) => {
    const status = await lockReviewWorkspace(tx, workspaceId);
    const key = { workspaceId_shapeId: { workspaceId, shapeId: shape } };
    const existing = await tx.reviewThread.findUnique({ where: key, select: { id: true, resolvedAt: true } });
    if (existing) return { threadId: existing.id, exists: true } as const;
    if (status === "DONE") return { error: "Move this workspace out of Done before adding review feedback." } as const;
    const thread = await tx.reviewThread.create({
      data: { workspaceId, shapeId: shape, shapeLabel, comments: { create: { authorId: user.id, body } } },
      select: { id: true },
    });
    await tx.workspace.update({ where: { id: workspaceId }, data: { reviewRevision: { increment: 1 } } });
    return { threadId: thread.id, exists: false } as const;
  });
  if ("error" in result) return result;
  revalidatePath("/workspaces");
  return { ...result, snapshot: await readWorkspaceReview(workspaceId) };
}

export async function replyToShapeReview(workspaceId: string, threadId: string, input: string) {
  const user = await requireReviewer(workspaceId);
  const body = commentBody.parse(input);
  const id = threadKey.parse(threadId);
  const result = await prisma.$transaction(async (tx) => {
    await lockReviewWorkspace(tx, workspaceId);
    const thread = await tx.reviewThread.findFirst({ where: { id, workspaceId }, select: { id: true, resolvedAt: true } });
    if (!thread) return "Review thread not found.";
    if (thread.resolvedAt) return "Reopen this thread before replying.";
    await tx.reviewComment.create({ data: { threadId: id, body, authorId: user.id } });
    await tx.workspace.update({ where: { id: workspaceId }, data: { reviewRevision: { increment: 1 } } });
  });
  if (result) return { error: result };
  return { snapshot: await readWorkspaceReview(workspaceId) };
}

export async function setShapeReviewResolved(workspaceId: string, threadId: string, resolved: boolean) {
  const user = await requireReviewer(workspaceId);
  const id = threadKey.parse(threadId);
  const result = await prisma.$transaction(async (tx) => {
    const status = await lockReviewWorkspace(tx, workspaceId);
    const thread = await tx.reviewThread.findFirst({
      where: { id, workspaceId },
      select: { resolvedAt: true, shapeLabel: true },
    });
    if (!thread) return "Review thread not found.";
    if (!!thread.resolvedAt === resolved) return;
    if (!resolved && status === "DONE") return "Move this workspace out of Done before reopening feedback.";
    await tx.reviewThread.update({
      where: { id },
      data: { resolvedAt: resolved ? new Date() : null, resolvedById: resolved ? user.id : null },
    });
    await tx.workspace.update({ where: { id: workspaceId }, data: { reviewRevision: { increment: 1 } } });
    await tx.workspaceEvent.create({
      data: { workspaceId, actorId: user.id, kind: resolved ? "THREAD_RESOLVED" : "THREAD_REOPENED", shapeLabel: thread.shapeLabel },
    });
  });
  if (result) return { error: result };
  revalidatePath("/workspaces");
  return { snapshot: await readWorkspaceReview(workspaceId) };
}
