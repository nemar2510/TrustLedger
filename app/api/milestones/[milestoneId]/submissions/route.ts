import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

// Validate freelancer submission data.
const submissionSchema = z.object({
  description: z
    .string()
    .trim()
    .min(10, "Submission description must contain at least 10 characters.")
    .max(3000, "Submission description cannot exceed 3000 characters."),

  deliverableUrl: z
    .string()
    .trim()
    .url("Please provide a valid deliverable URL.")
    .optional(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ milestoneId: string }> }
) {
  try {
    // 1. Verify authentication.
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { message: "You must be logged in to submit work." },
        { status: 401 }
      );
    }

    // 2. Only freelancers can submit work.
    if (session.user.role !== "FREELANCER") {
      return NextResponse.json(
        { message: "Only freelancers can submit milestone work." },
        { status: 403 }
      );
    }

    // 3. Get milestone ID.
    const { milestoneId } = await params;

    // 4. Validate request body.
    const body = await request.json();

    const validated = submissionSchema.safeParse(body);

    if (!validated.success) {
      return NextResponse.json(
        {
          message: "Invalid submission information.",
          errors: validated.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { description, deliverableUrl } = validated.data;

    // 5. Save submission inside a database transaction.
    const result = await prisma.$transaction(
      async (transaction) => {
        // Lock the milestone row to prevent concurrent submissions.
        const lockedMilestones = await transaction.$queryRaw<
          Array<{ id: string }>
        >`
          SELECT "id"
          FROM "Milestone"
          WHERE "id" = ${milestoneId}
          FOR UPDATE
        `;

        if (lockedMilestones.length === 0) {
          throw new Error("MILESTONE_NOT_FOUND");
        }

        // Retrieve milestone and its project.
        const milestone = await transaction.milestone.findUnique({
          where: {
            id: milestoneId,
          },
          select: {
            id: true,
            title: true,
            workStatus: true,

            project: {
              select: {
                id: true,
                title: true,
                status: true,
                freelancerId: true,
              },
            },
          },
        });

        if (!milestone) {
          throw new Error("MILESTONE_NOT_FOUND");
        }

        // 6. Verify project assignment.
        if (
          milestone.project.freelancerId !== session.user.id
        ) {
          throw new Error("PROJECT_NOT_ASSIGNED");
        }

        // 7. Project must be active.
        if (milestone.project.status !== "ACTIVE") {
          throw new Error("PROJECT_NOT_ACTIVE");
        }

        // 8. Validate milestone work status.
        const allowedStatuses = [
          "NOT_STARTED",
          "IN_PROGRESS",
          "REJECTED",
        ] as const;

        if (
          !allowedStatuses.includes(
            milestone.workStatus as (typeof allowedStatuses)[number]
          )
        ) {
          if (milestone.workStatus === "SUBMITTED") {
            throw new Error("SUBMISSION_ALREADY_PENDING");
          }

          if (milestone.workStatus === "APPROVED") {
            throw new Error("MILESTONE_ALREADY_APPROVED");
          }

          throw new Error("INVALID_MILESTONE_STATUS");
        }

        // 9. Create a new submission.
        const submission = await transaction.submission.create({
          data: {
            milestoneId: milestone.id,
            freelancerId: session.user.id,
            description,
            deliverableUrl: deliverableUrl ?? null,
            status: "SUBMITTED",
          },
          select: {
            id: true,
            milestoneId: true,
            description: true,
            deliverableUrl: true,
            status: true,
            submittedAt: true,
          },
        });

        // 10. Update milestone work status.
        await transaction.milestone.update({
          where: {
            id: milestone.id,
          },
          data: {
            workStatus: "SUBMITTED",
          },
        });

        // 11. Record the submission in the audit trail.
        await transaction.auditLog.create({
          data: {
            actorId: session.user.id,
            action: "MILESTONE_SUBMITTED",
            entityType: "SUBMISSION",
            entityId: submission.id,
            metadata: {
              milestoneId: milestone.id,
              milestoneTitle: milestone.title,
              projectId: milestone.project.id,
              projectTitle: milestone.project.title,
              submissionStatus: "SUBMITTED",
            },
          },
        });

        return submission;
      },
      {
        isolationLevel: "ReadCommitted",
      }
    );

    // 12. Return successful response.
    return NextResponse.json(
      {
        success: true,
        message: "Milestone work submitted successfully.",
        submission: result,
      },
      { status: 201 }
    );

  } catch (error) {
    // Handle expected errors.
    if (error instanceof Error) {
      switch (error.message) {
        case "MILESTONE_NOT_FOUND":
          return NextResponse.json(
            { message: "Milestone not found." },
            { status: 404 }
          );

        case "PROJECT_NOT_ASSIGNED":
          return NextResponse.json(
            {
              message:
                "This milestone does not belong to a project assigned to you.",
            },
            { status: 403 }
          );

        case "PROJECT_NOT_ACTIVE":
          return NextResponse.json(
            {
              message:
                "Work can only be submitted for active projects.",
            },
            { status: 409 }
          );

        case "SUBMISSION_ALREADY_PENDING":
          return NextResponse.json(
            {
              message:
                "A submission is already waiting for client review.",
            },
            { status: 409 }
          );

        case "MILESTONE_ALREADY_APPROVED":
          return NextResponse.json(
            {
              message:
                "This milestone has already been approved.",
            },
            { status: 409 }
          );

        case "INVALID_MILESTONE_STATUS":
          return NextResponse.json(
            {
              message:
                "This milestone is not currently accepting submissions.",
            },
            { status: 409 }
          );
      }
    }

    console.error("Milestone submission error:", error);

    return NextResponse.json(
      {
        message:
          "Unable to submit milestone work. Please try again.",
      },
      { status: 500 }
    );
  }
}