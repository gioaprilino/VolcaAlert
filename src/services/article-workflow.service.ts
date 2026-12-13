
import {
  ContentStatus,
  WorkflowAction,
  WorkflowActorRole,
} from "@prisma/client";

import { prisma } from "../lib/prisma";

interface WorkflowActor {
  id: string;
  role: WorkflowActorRole;
}

interface TransitionInput {
  contentId: string;
  actor: WorkflowActor;
  note?: string;
}

export class WorkflowError extends Error {
  constructor(
    message: string,
    public statusCode: number,
  ) {
    super(message);
    this.name = "WorkflowError";
  }
}

class ArticleWorkflowService {
  private async transition(
    input: TransitionInput,
    expectedStatus: ContentStatus,
    nextStatus: ContentStatus,
    action: WorkflowAction,
    allowedRole: WorkflowActorRole,
  ) {
    const { contentId, actor, note } = input;

    if (actor.role !== allowedRole) {
      throw new WorkflowError(
        "Anda tidak memiliki kewenangan untuk melakukan tindakan ini.",
        403,
      );
    }

    if (note !== undefined && note.length > 5000) {
      throw new WorkflowError("Catatan maksimal 5000 karakter.", 400);
    }

    return prisma.$transaction(async (tx) => {
      const article = await tx.generatedContent.findUnique({
        where: { id: contentId },
        select: { id: true, status: true },
      });

      if (!article) {
        throw new WorkflowError("Artikel tidak ditemukan.", 404);
      }

      if (article.status !== expectedStatus) {
        throw new WorkflowError(
          `Status artikel harus ${expectedStatus}. Status saat ini: ${article.status}.`,
          409,
        );
      }

      // Conditional update prevents concurrent transitions.
      const updated = await tx.generatedContent.updateMany({
        where: {
          id: contentId,
          status: expectedStatus,
        },
        data: {
          status: nextStatus,
        },
      });

      if (updated.count !== 1) {
        throw new WorkflowError(
          "Status artikel berubah. Silakan muat ulang data.",
          409,
        );
      }

      await tx.articleWorkflowHistory.create({
        data: {
          contentId,
          action,
          actorId: actor.id,
          actorRole: actor.role,
          note: note?.trim() || null,
        },
      });

      return tx.generatedContent.findUnique({
        where: { id: contentId },
        include: {
          workflowHistory: {
            orderBy: { createdAt: "asc" },
          },
        },
      });
    });
  }

  // Editor submits draft for editorial review.
  submitForReview(input: TransitionInput) {
    return this.transition(
      input,
      ContentStatus.DRAFT,
      ContentStatus.PENDING_REVIEW,
      WorkflowAction.SUBMITTED_FOR_REVIEW,
      WorkflowActorRole.EDITOR,
    );
  }

  // Editor returns article to draft for revision.
  returnForRevision(input: TransitionInput) {
    if (!input.note?.trim()) {
      throw new WorkflowError(
        "Catatan revisi wajib diisi.",
        400,
      );
    }

    return this.transition(
      input,
      ContentStatus.PENDING_REVIEW,
      ContentStatus.DRAFT,
      WorkflowAction.RETURNED_FOR_REVISION,
      WorkflowActorRole.EDITOR,
    );
  }

  // Editor submits reviewed article to an authorized approver.
  submitForApproval(input: TransitionInput) {
    return this.transition(
      input,
      ContentStatus.PENDING_REVIEW,
      ContentStatus.PENDING_APPROVAL,
      WorkflowAction.SUBMITTED_FOR_APPROVAL,
      WorkflowActorRole.EDITOR,
    );
  }

  // Authorized approver approves the article.
  approve(input: TransitionInput) {
    return this.transition(
      input,
      ContentStatus.PENDING_APPROVAL,
      ContentStatus.APPROVED,
      WorkflowAction.APPROVED,
      WorkflowActorRole.APPROVER,
    );
  }

  // Authorized approver rejects the article.
  reject(input: TransitionInput) {
    if (!input.note?.trim()) {
      throw new WorkflowError(
        "Alasan penolakan wajib diisi.",
        400,
      );
    }

    return this.transition(
      input,
      ContentStatus.PENDING_APPROVAL,
      ContentStatus.REJECTED,
      WorkflowAction.REJECTED,
      WorkflowActorRole.APPROVER,
    );
  }

  // Only an authorized approver can publish an approved article.
  publish(input: TransitionInput) {
    return this.transition(
      input,
      ContentStatus.APPROVED,
      ContentStatus.PUBLISHED,
      WorkflowAction.PUBLISHED,
      WorkflowActorRole.APPROVER,
    );
  }
}

export const articleWorkflowService =
  new ArticleWorkflowService();

