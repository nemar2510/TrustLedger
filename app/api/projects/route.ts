import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const milestoneSchema = z.object({
  title: z.string().trim().min(3).max(100),
  description: z.string().trim().min(10).max(500),
  amountRupees: z.number().finite().positive(),
  sequence: z.number().int().positive(),
  estimatedDays: z.number().int().positive(),
});

const createProjectSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Project title must contain at least 3 characters.")
    .max(100, "Project title cannot exceed 100 characters."),

  description: z
    .string()
    .trim()
    .min(10, "Description must contain at least 10 characters.")
    .max(2000, "Description cannot exceed 2000 characters."),

  budget: z
    .string()
    .trim()
    .regex(
      /^(0|[1-9]\d{0,8})(\.\d{1,2})?$/,
      "Enter a valid budget with up to two decimal places."
    ),

  deadline: z.string().datetime({ offset: true }).optional(),

  milestones: z.array(milestoneSchema).min(2).max(10).optional(),
});

function convertRupeesToPaise(amount: string): bigint {
  const [rupees, paise = ""] = amount.split(".");

  return (
    BigInt(rupees) * BigInt(100) +
    BigInt(paise.padEnd(2, "0"))
  );
}

function convertNumberToPaise(amount: number): bigint {
  const roundedPaise = Math.round(amount * 100);

  if (
    !Number.isSafeInteger(roundedPaise) ||
    Math.abs(amount * 100 - roundedPaise) > 0.000001
  ) {
    throw new Error("INVALID_MILESTONE_AMOUNT");
  }

  return BigInt(roundedPaise);
}

export async function POST(request: NextRequest) {
  try {
    // 1. Authentication.
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { message: "You must be logged in to create a project." },
        { status: 401 }
      );
    }

    // 2. Role verification.
    if (session.user.role !== "CLIENT") {
      return NextResponse.json(
        { message: "Only clients can create projects." },
        { status: 403 }
      );
    }

    // 3. Parse request.
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { message: "Invalid JSON request." },
        { status: 400 }
      );
    }

    // 4. Validate project and optional milestone data.
    const validated = createProjectSchema.safeParse(body);

    if (!validated.success) {
      return NextResponse.json(
        {
          message: "Invalid project details.",
          errors: validated.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const {
      title,
      description,
      budget,
      deadline,
      milestones,
    } = validated.data;

    // 5. Exact budget conversion.
    const budgetPaise = convertRupeesToPaise(budget);

    if (
      budgetPaise <= BigInt(0) ||
      budgetPaise > BigInt("10000000000")
    ) {
      return NextResponse.json(
        {
          message:
            "Budget must be greater than zero and cannot exceed ₹10 crore.",
        },
        { status: 400 }
      );
    }

    // 6. Validate project deadline.
    const deadlineDate = deadline ? new Date(deadline) : null;

    if (
      deadlineDate &&
      deadlineDate.getTime() <= Date.now()
    ) {
      return NextResponse.json(
        { message: "Project deadline must be in the future." },
        { status: 400 }
      );
    }

    // 7. Validate and convert confirmed milestones.
    const preparedMilestones = milestones?.map((milestone) => ({
      ...milestone,
      amountPaise: convertNumberToPaise(
        milestone.amountRupees
      ),
    }));

    if (preparedMilestones) {
      const sequences = preparedMilestones.map(
        (milestone) => milestone.sequence
      );

      const uniqueSequences = new Set(sequences);

      if (
        uniqueSequences.size !== preparedMilestones.length ||
        !sequences.every((sequence) => sequence > 0)
      ) {
        return NextResponse.json(
          { message: "Milestone sequence numbers must be unique." },
          { status: 400 }
        );
      }

      const milestoneTotal = preparedMilestones.reduce(
        (total, milestone) => total + milestone.amountPaise,
        BigInt(0)
      );

      if (milestoneTotal !== budgetPaise) {
        return NextResponse.json(
          {
            message:
              "The total of all milestones must exactly match the project budget.",
          },
          { status: 400 }
        );
      }
    }

    // 8. Create project, milestones and audit records atomically.
    const result = await prisma.$transaction(
      async (transaction) => {
        const project = await transaction.project.create({
          data: {
            title,
            description,
            budgetPaise,
            deadline: deadlineDate,
            clientId: session.user.id,
          },
        });

        await transaction.auditLog.create({
          data: {
            actorId: session.user.id,
            action: "PROJECT_CREATED",
            entityType: "PROJECT",
            entityId: project.id,
            metadata: {
              title: project.title,
              budgetPaise: budgetPaise.toString(),
              milestoneCount: preparedMilestones?.length ?? 0,
            },
          },
        });

        const createdMilestones = [];

        if (preparedMilestones) {
          const sortedMilestones = [...preparedMilestones].sort(
            (a, b) => a.sequence - b.sequence
          );

          for (const milestone of sortedMilestones) {
            const createdMilestone =
              await transaction.milestone.create({
                data: {
                  title: milestone.title,
                  description: milestone.description,
                  amountPaise: milestone.amountPaise,
                  sequence: milestone.sequence,
                  projectId: project.id,
                },
              });

            await transaction.auditLog.create({
              data: {
                actorId: session.user.id,
                action: "MILESTONE_CREATED",
                entityType: "MILESTONE",
                entityId: createdMilestone.id,
                metadata: {
                  projectId: project.id,
                  title: createdMilestone.title,
                  amountPaise:
                    createdMilestone.amountPaise.toString(),
                  sequence: createdMilestone.sequence,
                  estimatedDays: milestone.estimatedDays,
                  source: "CLIENT_CONFIRMED_AI_SUGGESTION",
                },
              },
            });

            createdMilestones.push(createdMilestone);
          }
        }

        return {
          project,
          milestones: createdMilestones,
        };
      },
      {
        isolationLevel: "ReadCommitted",
      }
    );

    // 9. Return successful result.
    return NextResponse.json(
      {
        success: true,
        message: "Project created successfully.",
        project: {
          ...result.project,
          budgetPaise: result.project.budgetPaise.toString(),
        },
        milestones: result.milestones.map((milestone) => ({
          ...milestone,
          amountPaise: milestone.amountPaise.toString(),
        })),
      },
      { status: 201 }
    );
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "INVALID_MILESTONE_AMOUNT"
    ) {
      return NextResponse.json(
        {
          message:
            "Milestone amounts must be valid rupee amounts with at most two decimal places.",
        },
        { status: 400 }
      );
    }

    console.error("Project creation error:", error);

    return NextResponse.json(
      { message: "Unable to create project. Please try again." },
      { status: 500 }
    );
  }
}