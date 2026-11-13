import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

type RouteContext = {
  params: Promise<{
    projectId: string;
  }>;
};

const assignFreelancerSchema = z.object({
  freelancerId: z.string().min(1, "Freelancer ID is required."),
});


// ============================================
// GET: Retrieve freelancers and project assignment
// ============================================

export async function GET(
  _request: NextRequest,
  { params }: RouteContext
) {
  try {
    // 1. Verify authentication.
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { message: "You must be logged in." },
        { status: 401 }
      );
    }

    // 2. Only clients can retrieve assignment options.
    if (session.user.role !== "CLIENT") {
      return NextResponse.json(
        { message: "Only clients can access this resource." },
        { status: 403 }
      );
    }

    const { projectId } = await params;

    // 3. Verify project ownership.
    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        clientId: session.user.id,
      },
      select: {
        id: true,
        title: true,
        status: true,
        freelancerId: true,
      },
    });

    if (!project) {
      return NextResponse.json(
        { message: "Project not found." },
        { status: 404 }
      );
    }

    // 4. Retrieve registered freelancers.
    const freelancers = await prisma.user.findMany({
      where: {
        role: "FREELANCER",
      },
      select: {
        id: true,
        name: true,
      },
      orderBy: {
        createdAt: "asc",
      },
    });

    // 5. Retrieve the currently assigned freelancer.
    const assignedFreelancer = project.freelancerId
      ? await prisma.user.findUnique({
          where: {
            id: project.freelancerId,
          },
          select: {
            id: true,
            name: true,
          },
        })
      : null;

    return NextResponse.json(
      {
        success: true,
        project: {
          id: project.id,
          title: project.title,
          status: project.status,
          freelancerId: project.freelancerId,
          freelancer: assignedFreelancer,
        },
        freelancers,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Freelancer retrieval error:", error);

    return NextResponse.json(
      { message: "Unable to retrieve freelancers." },
      { status: 500 }
    );
  }
}


// ============================================
// POST: Assign a freelancer to a project
// ============================================

export async function POST(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    // 1. Verify authentication.
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { message: "You must be logged in to assign a freelancer." },
        { status: 401 }
      );
    }

    // 2. Only clients can assign freelancers.
    if (session.user.role !== "CLIENT") {
      return NextResponse.json(
        { message: "Only clients can assign freelancers." },
        { status: 403 }
      );
    }

    const { projectId } = await params;

    // 3. Validate request body.
    const body = await request.json();

    const validation =
      assignFreelancerSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          message: "Invalid freelancer information.",
          errors: validation.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { freelancerId } = validation.data;

    // 4. Perform assignment inside a database transaction.
    const result = await prisma.$transaction(
      async (transaction) => {

        // Lock the owned project row.
        // This prevents concurrent assignment requests
        // from changing the same project simultaneously.
        const lockedProjects = await transaction.$queryRaw<
          Array<{ id: string }>
        >`
          SELECT "id"
          FROM "Project"
          WHERE "id" = ${projectId}
          AND "clientId" = ${session.user.id}
          FOR UPDATE
        `;

        if (lockedProjects.length === 0) {
          throw new Error("PROJECT_NOT_FOUND");
        }

        // Retrieve the locked project.
        const project =
          await transaction.project.findUnique({
            where: {
              id: projectId,
            },
            select: {
              id: true,
              title: true,
              status: true,
              freelancerId: true,
            },
          });

        if (!project) {
          throw new Error("PROJECT_NOT_FOUND");
        }

        // 5. Only ACTIVE projects can receive assignments.
        if (project.status !== "ACTIVE") {
          throw new Error("PROJECT_NOT_ACTIVE");
        }

        // 6. Verify that the selected user is a freelancer.
        const freelancer =
          await transaction.user.findFirst({
            where: {
              id: freelancerId,
              role: "FREELANCER",
            },
            select: {
              id: true,
              name: true,
            },
          });

        if (!freelancer) {
          throw new Error("FREELANCER_NOT_FOUND");
        }

        // 7. Prevent replacing an existing assignment.
        if (project.freelancerId) {

          // A repeated request for the same freelancer
          // is treated as an idempotent success.
          if (project.freelancerId === freelancerId) {
            return {
              project,
              freelancer,
              alreadyAssigned: true,
            };
          }

          throw new Error("FREELANCER_ALREADY_ASSIGNED");
        }

        // 8. Update the project.
        const updatedProject =
          await transaction.project.update({
            where: {
              id: project.id,
            },
            data: {
              freelancerId: freelancer.id,
            },
            select: {
              id: true,
              title: true,
              status: true,
              freelancerId: true,
            },
          });

        // 9. Record the assignment in the audit trail.
        await transaction.auditLog.create({
          data: {
            actorId: session.user.id,
            action: "FREELANCER_ASSIGNED",
            entityType: "PROJECT",
            entityId: project.id,
            metadata: {
              projectTitle: project.title,
              freelancerId: freelancer.id,
              freelancerName: freelancer.name,
            },
          },
        });

        return {
          project: updatedProject,
          freelancer,
          alreadyAssigned: false,
        };
      },
      {
        isolationLevel: "ReadCommitted",
      }
    );

    // 10. Return successful response.
    return NextResponse.json(
      {
        success: true,
        message: result.alreadyAssigned
          ? "This freelancer is already assigned."
          : "Freelancer assigned successfully.",
        project: result.project,
        freelancer: result.freelancer,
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

        case "PROJECT_NOT_ACTIVE":
          return NextResponse.json(
            {
              message:
                "Only active projects can receive freelancer assignments.",
            },
            { status: 409 }
          );

        case "FREELANCER_NOT_FOUND":
          return NextResponse.json(
            {
              message:
                "The selected freelancer does not exist or is not registered as a freelancer.",
            },
            { status: 404 }
          );

        case "FREELANCER_ALREADY_ASSIGNED":
          return NextResponse.json(
            {
              message:
                "A freelancer has already been assigned to this project.",
            },
            { status: 409 }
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

    console.error("Freelancer assignment error:", error);

    return NextResponse.json(
      { message: "Unable to assign freelancer. Please try again." },
      { status: 500 }
    );
  }
}