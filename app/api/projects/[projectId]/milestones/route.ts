import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

// Validate milestone information received from the frontend.
const createMilestoneSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Milestone title must contain at least 3 characters.")
    .max(100, "Milestone title cannot exceed 100 characters."),

  description: z
    .string()
    .trim()
    .min(10, "Description must contain at least 10 characters.")
    .max(2000, "Description cannot exceed 2000 characters."),

  amount: z
    .string()
    .trim()
    .regex(
      /^(0|[1-9]\d{0,8})(\.\d{1,2})?$/,
      "Enter a valid amount with up to two decimal places."
    ),

  dueDate: z
    .string()
    .datetime({ offset: true })
    .optional(),
});

// Convert Rupees into Paise without floating-point calculations.
function convertRupeesToPaise(amount: string): bigint {
  const [rupees, paise = ""] = amount.split(".");

  return (
    BigInt(rupees) * BigInt(100) +
    BigInt(paise.padEnd(2, "0"))
  );
}

// Check Prisma database error codes safely.
function hasPrismaErrorCode(
  error: unknown,
  code: string
): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}

// POST: Create a milestone for a project.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    // 1. Verify authentication.
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        {
          message: "You must be logged in to create a milestone.",
        },
        { status: 401 }
      );
    }

    // 2. Only clients can create milestones.
    if (session.user.role !== "CLIENT") {
      return NextResponse.json(
        {
          message: "Only clients can create milestones.",
        },
        { status: 403 }
      );
    }

    // 3. Get project ID from the dynamic route.
    const { projectId } = await params;

    // 4. Parse request body.
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { message: "Invalid JSON request." },
        { status: 400 }
      );
    }

    // 5. Validate incoming data.
    const validated = createMilestoneSchema.safeParse(body);

    if (!validated.success) {
      return NextResponse.json(
        {
          message: "Invalid milestone details.",
          errors: validated.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { title, description, amount, dueDate } =
      validated.data;

    // 6. Convert amount into paise.
    const amountPaise = convertRupeesToPaise(amount);

    if (amountPaise <= BigInt(0)) {
      return NextResponse.json(
        {
          message: "Milestone amount must be greater than zero.",
        },
        { status: 400 }
      );
    }

    if (amountPaise > BigInt("10000000000")) {
      return NextResponse.json(
        {
          message:
            "Milestone amount exceeds the maximum permitted amount.",
        },
        { status: 400 }
      );
    }

    // 7. Validate optional deadline.
    const dueDateValue = dueDate ? new Date(dueDate) : null;

    if (
      dueDateValue &&
      dueDateValue.getTime() <= Date.now()
    ) {
      return NextResponse.json(
        {
          message: "Milestone deadline must be in the future.",
        },
        { status: 400 }
      );
    }

    // 8. Create milestone and audit record atomically.
    const milestone = await prisma.$transaction(
      async (transaction) => {

        // LOCK THE PROJECT ROW.
        //
        // Other milestone creation requests for this same
        // project must wait until this transaction finishes.
        //
        // This prevents simultaneous requests from calculating
        // the same remaining budget or sequence number.

        const lockedProjects = await transaction.$queryRaw<
          Array<{ id: string }>
        >`
          SELECT "id"
          FROM "Project"
          WHERE "id" = ${projectId}
          AND "clientId" = ${session.user.id}
          FOR UPDATE
        `;

        // Verify project ownership.
        if (lockedProjects.length === 0) {
          throw new Error("PROJECT_NOT_FOUND");
        }

        // Read the project after obtaining the lock.
        const project = await transaction.project.findFirst({
          where: {
            id: projectId,
            clientId: session.user.id,
          },
          select: {
            id: true,
            budgetPaise: true,
            status: true,
          },
        });

        if (!project) {
          throw new Error("PROJECT_NOT_FOUND");
        }

        // Milestones can only be created while the project is a draft.
        if (project.status !== "DRAFT") {
          throw new Error("PROJECT_NOT_EDITABLE");
        }

        // Calculate existing milestone total.
        const existingMilestones =
          await transaction.milestone.aggregate({
            where: {
              projectId: project.id,
            },
            _sum: {
              amountPaise: true,
            },
            _max: {
              sequence: true,
            },
          });

        const existingTotal =
          existingMilestones._sum.amountPaise ??
          BigInt(0);

        const newTotal = existingTotal + amountPaise;

        // Prevent milestone total from exceeding project budget.
        if (newTotal > project.budgetPaise) {
          throw new Error("MILESTONE_BUDGET_EXCEEDED");
        }

        // Assign the next sequence number safely.
        const nextSequence =
          (existingMilestones._max.sequence ?? 0) + 1;

        // Create milestone.
        const createdMilestone =
          await transaction.milestone.create({
            data: {
              title,
              description,
              amountPaise,
              sequence: nextSequence,
              dueDate: dueDateValue,
              projectId: project.id,
            },
            select: {
              id: true,
              title: true,
              description: true,
              amountPaise: true,
              sequence: true,
              dueDate: true,
              paymentStatus: true,
              workStatus: true,
              createdAt: true,
            },
          });

        // Record the creation in the audit trail.
        await transaction.auditLog.create({
          data: {
            actorId: session.user.id,
            action: "MILESTONE_CREATED",
            entityType: "MILESTONE",
            entityId: createdMilestone.id,
            metadata: {
              projectId: project.id,
              title: createdMilestone.title,
              amountPaise: amountPaise.toString(),
              sequence: nextSequence,
            },
          },
        });

        return createdMilestone;
      },
      {
        // The project row lock serializes milestone creation
        // for this project. ReadCommitted allows the next
        // transaction to see the previous committed milestone.
        isolationLevel: "ReadCommitted",
      }
    );

    // 9. Return the created milestone.
    return NextResponse.json(
      {
        success: true,
        message: "Milestone created successfully.",
        milestone: {
          ...milestone,
          amountPaise: milestone.amountPaise.toString(),
        },
      },
      { status: 201 }
    );

  } catch (error) {

    // Handle expected application errors.
    if (error instanceof Error) {
      switch (error.message) {

        case "PROJECT_NOT_FOUND":
          return NextResponse.json(
            { message: "Project not found." },
            { status: 404 }
          );

        case "PROJECT_NOT_EDITABLE":
          return NextResponse.json(
            {
              message:
                "Milestones cannot be added to this project in its current state.",
            },
            { status: 409 }
          );

        case "MILESTONE_BUDGET_EXCEEDED":
          return NextResponse.json(
            {
              message:
                "The milestone amount exceeds the remaining project budget.",
            },
            { status: 400 }
          );
      }
    }

    // Handle Prisma transaction conflicts.
    if (
      hasPrismaErrorCode(error, "P2034") ||
      hasPrismaErrorCode(error, "P2002")
    ) {
      return NextResponse.json(
        {
          message:
            "A concurrent milestone update occurred. Please try again.",
        },
        { status: 409 }
      );
    }

    console.error("Milestone creation error:", error);

    return NextResponse.json(
      {
        message: "Unable to create milestone. Please try again.",
      },
      { status: 500 }
    );
  }
}