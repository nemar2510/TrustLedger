import { NextRequest, NextResponse } from "next/server";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    // 1. Verify authentication.
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { message: "You must be logged in to confirm a project." },
        { status: 401 }
      );
    }

    // 2. Only clients can confirm projects.
    if (session.user.role !== "CLIENT") {
      return NextResponse.json(
        { message: "Only clients can confirm projects." },
        { status: 403 }
      );
    }

    // 3. Get project ID.
    const { projectId } = await params;

    // 4. Confirm project inside a database transaction.
    const confirmedProject = await prisma.$transaction(
      async (transaction) => {
        // Verify project ownership.
        const project = await transaction.project.findFirst({
          where: {
            id: projectId,
            clientId: session.user.id,
          },
          select: {
            id: true,
            title: true,
            budgetPaise: true,
            status: true,
          },
        });

        if (!project) {
          throw new Error("PROJECT_NOT_FOUND");
        }

        // Only draft projects can be confirmed.
        if (project.status !== "DRAFT") {
          throw new Error("PROJECT_NOT_DRAFT");
        }

        // Calculate the total allocated milestone budget.
        const milestoneTotal =
          await transaction.milestone.aggregate({
            where: {
              projectId: project.id,
            },
            _sum: {
              amountPaise: true,
            },
            _count: {
              _all: true,
            },
          });

        const allocatedBudget =
          milestoneTotal._sum.amountPaise ?? BigInt(0);

        // A project must contain at least one milestone.
        if (milestoneTotal._count._all === 0) {
          throw new Error("NO_MILESTONES");
        }

        // Require exact budget allocation.
        if (allocatedBudget !== project.budgetPaise) {
          throw new Error("BUDGET_MISMATCH");
        }

        // Update project status.
        const updatedProject =
          await transaction.project.update({
            where: {
              id: project.id,
            },
            data: {
              status: "ACTIVE",
            },
            select: {
              id: true,
              title: true,
              budgetPaise: true,
              status: true,
              updatedAt: true,
            },
          });

        // Record project confirmation in the audit trail.
        await transaction.auditLog.create({
          data: {
            actorId: session.user.id,
            action: "PROJECT_CONFIRMED",
            entityType: "PROJECT",
            entityId: project.id,
            metadata: {
              projectTitle: project.title,
              budgetPaise: project.budgetPaise.toString(),
              allocatedBudgetPaise: allocatedBudget.toString(),
              milestoneCount: milestoneTotal._count._all,
            },
          },
        });

        return updatedProject;
      },
      {
        isolationLevel: "Serializable",
      }
    );

    // 5. Return successful confirmation.
    return NextResponse.json(
      {
        success: true,
        message: "Project confirmed successfully.",
        project: {
          ...confirmedProject,
          budgetPaise: confirmedProject.budgetPaise.toString(),
        },
      },
      { status: 200 }
    );
  } catch (error) {
    // Handle expected errors.
    if (error instanceof Error) {
      switch (error.message) {
        case "PROJECT_NOT_FOUND":
          return NextResponse.json(
            { message: "Project not found." },
            { status: 404 }
          );

        case "PROJECT_NOT_DRAFT":
          return NextResponse.json(
            { message: "This project has already been confirmed or is not editable." },
            { status: 409 }
          );

        case "NO_MILESTONES":
          return NextResponse.json(
            { message: "Create at least one milestone before confirming the project." },
            { status: 400 }
          );

        case "BUDGET_MISMATCH":
          return NextResponse.json(
            {
              message:
                "The total milestone allocation must exactly match the project budget.",
            },
            { status: 400 }
          );
      }

      // Handle concurrent transaction conflicts.
      if ("code" in error && error.code === "P2034") {
        return NextResponse.json(
          {
            message:
              "A concurrent update occurred. Please try again.",
          },
          { status: 409 }
        );
      }
    }

    console.error("Project confirmation error:", error);

    return NextResponse.json(
      { message: "Unable to confirm project. Please try again." },
      { status: 500 }
    );
  }
}