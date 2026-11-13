import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const reviewSchema = z
  .object({
    action: z.enum(["APPROVE", "REJECT"]),
    feedback: z.string().trim().max(2000).optional(),
  })
  .refine(
    (data) =>
      data.action !== "REJECT" ||
      (data.feedback?.length ?? 0) >= 3,
    {
      message: "Please provide feedback when rejecting a submission.",
      path: ["feedback"],
    }
  );

class ReviewError extends Error {
  constructor(
    public statusCode: number,
    message: string
  ) {
    super(message);
    this.name = "ReviewError";
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ submissionId: string }> }
) {
  try {
    // 1. Authenticate the user.
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json(
        { message: "Authentication required." },
        { status: 401 }
      );
    }

    // 2. Only clients can review submissions.
    if (session.user.role !== "CLIENT") {
      return NextResponse.json(
        { message: "Only clients can review submissions." },
        { status: 403 }
      );
    }

    // 3. Validate the request body.
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { message: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const validation = reviewSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          message:
            validation.error.issues[0]?.message ??
            "Invalid review information.",
        },
        { status: 400 }
      );
    }

    const { action, feedback } = validation.data;
    const { submissionId } = await params;

    // 4. Review the submission inside a transaction.
    const result = await prisma.$transaction(
      async (transaction) => {
        // Lock the submission row to prevent concurrent reviews.
        const lockedSubmissions = await transaction.$queryRaw<
          Array<{ id: string }>
        >`
          SELECT "id"
          FROM "Submission"
          WHERE "id" = ${submissionId}
          FOR UPDATE
        `;

        if (lockedSubmissions.length === 0) {
          throw new ReviewError(
            404,
            "Submission not found."
          );
        }

        // Retrieve submission and verify project ownership.
        const submission = await transaction.submission.findUnique({
          where: {
            id: submissionId,
          },
          select: {
            id: true,
            description: true,
            status: true,

            milestone: {
              select: {
                id: true,
                title: true,
                workStatus: true,

                project: {
                  select: {
                    id: true,
                    title: true,
                    clientId: true,
                    status: true,
                  },
                },
              },
            },
          },
        });

        if (!submission) {
          throw new ReviewError(
            404,
            "Submission not found."
          );
        }

        // Verify that this client owns the project.
        if (
          submission.milestone.project.clientId !==
          session.user.id
        ) {
          throw new ReviewError(
            404,
            "Submission not found."
          );
        }

        if (submission.milestone.project.status !== "ACTIVE") {
          throw new ReviewError(
            409,
            "Only active projects can have submissions reviewed."
          );
        }

        // A submission can only be reviewed once.
        if (submission.status !== "SUBMITTED") {
          throw new ReviewError(
            409,
            "This submission has already been reviewed."
          );
        }

        // 5. Update submission status.
        const updatedSubmission =
          await transaction.submission.update({
            where: {
              id: submission.id,
            },
            data: {
              status:
                action === "APPROVE"
                  ? "APPROVED"
                  : "REJECTED",

              feedback: feedback?.trim() || null,

              reviewedAt: new Date(),
            },
          });

        // 6. Update milestone work status.
        await transaction.milestone.update({
          where: {
            id: submission.milestone.id,
          },
          data: {
            workStatus:
              action === "APPROVE"
                ? "APPROVED"
                : "REJECTED",
          },
        });

        // 7. Record the review in the audit log.
        await transaction.auditLog.create({
          data: {
            actorId: session.user.id,
            action:
              action === "APPROVE"
                ? "MILESTONE_SUBMISSION_APPROVED"
                : "MILESTONE_SUBMISSION_REJECTED",
            entityType: "SUBMISSION",
            entityId: submission.id,
            metadata: {
              projectId: submission.milestone.project.id,
              projectTitle: submission.milestone.project.title,
              milestoneId: submission.milestone.id,
              milestoneTitle: submission.milestone.title,
              reviewAction: action,
              feedback: feedback?.trim() || null,
            },
          },
        });

        return updatedSubmission;
      },
      {
        isolationLevel: "ReadCommitted",
      }
    );

    return NextResponse.json(
      {
        message:
          action === "APPROVE"
            ? "Submission approved successfully."
            : "Submission rejected successfully.",
        submission: {
          id: result.id,
          status: result.status,
          feedback: result.feedback,
          reviewedAt: result.reviewedAt,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof ReviewError) {
      return NextResponse.json(
        { message: error.message },
        { status: error.statusCode }
      );
    }

    console.error("Submission review error:", error);

    return NextResponse.json(
      { message: "Unable to review submission." },
      { status: 500 }
    );
  }
}