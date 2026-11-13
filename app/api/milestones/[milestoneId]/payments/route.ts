import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ milestoneId: string }> }
) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json(
        { message: "Please log in to continue." },
        { status: 401 }
      );
    }

    if (session.user.role !== "CLIENT") {
      return NextResponse.json(
        { message: "Only clients can create payment orders." },
        { status: 403 }
      );
    }

    const { milestoneId } = await params;

    if (!milestoneId) {
      return NextResponse.json(
        { message: "Milestone ID is required." },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      // Lock the milestone to prevent concurrent order creation.
      await tx.$queryRaw`
        SELECT "id"
        FROM "Milestone"
        WHERE "id" = ${milestoneId}
        FOR UPDATE
      `;

      const milestone = await tx.milestone.findUnique({
        where: {
          id: milestoneId,
        },
        include: {
          project: {
            select: {
              id: true,
              title: true,
              status: true,
              clientId: true,
            },
          },
        },
      });

      if (!milestone) {
        throw new Error("MILESTONE_NOT_FOUND");
      }

      // Verify project ownership.
      if (milestone.project.clientId !== session.user.id) {
        throw new Error("FORBIDDEN");
      }

      // Only active projects can receive payment orders.
      if (milestone.project.status !== "ACTIVE") {
        throw new Error("PROJECT_NOT_ACTIVE");
      }

      // Backend approval check: never rely only on UI visibility.
      if (milestone.workStatus !== "APPROVED") {
        throw new Error("MILESTONE_NOT_APPROVED");
      }

      // Return an existing order instead of creating duplicates.
      const existingPayment = await tx.payment.findFirst({
        where: {
          milestoneId,
          status: {
            in: ["CREATED", "PENDING", "AUTHORIZED", "CAPTURED"],
          },
        },
        orderBy: {
          createdAt: "desc",
        },
      });

      if (existingPayment) {
        return {
          payment: existingPayment,
          existing: true,
        };
      }

      if (
        milestone.paymentStatus !== "UNFUNDED" &&
        milestone.paymentStatus !== "FAILED"
      ) {
        throw new Error("INVALID_PAYMENT_STATUS");
      }

      // The amount comes from the database, never the browser.
      const mockOrderId = `mock_order_${randomUUID()}`;

      const payment = await tx.payment.create({
        data: {
          milestoneId,
          razorpayOrderId: mockOrderId,
          amountPaise: milestone.amountPaise,
          currency: "INR",
          status: "CREATED",
        },
      });

      await tx.milestone.update({
        where: {
          id: milestoneId,
        },
        data: {
          paymentStatus: "CREATED",
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: session.user.id,
          action: "MOCK_PAYMENT_ORDER_CREATED",
          entityType: "PAYMENT",
          entityId: payment.id,
          metadata: {
            projectId: milestone.project.id,
            projectTitle: milestone.project.title,
            milestoneId,
            amountPaise: milestone.amountPaise.toString(),
            currency: "INR",
            mockOrderId,
          },
        },
      });

      return {
        payment,
        existing: false,
      };
    });

    return NextResponse.json(
      {
        message: result.existing
          ? "An existing payment order was found."
          : "Mock payment order created successfully.",
        payment: {
          id: result.payment.id,
          orderId: result.payment.razorpayOrderId,
          amountPaise: result.payment.amountPaise.toString(),
          currency: result.payment.currency,
          status: result.payment.status,
        },
        simulated: true,
      },
      {
        status: result.existing ? 200 : 201,
      }
    );
  } catch (error) {
    if (error instanceof Error) {
      switch (error.message) {
        case "MILESTONE_NOT_FOUND":
          return NextResponse.json(
            { message: "Milestone not found." },
            { status: 404 }
          );

        case "FORBIDDEN":
          return NextResponse.json(
            { message: "You do not own this project." },
            { status: 403 }
          );

        case "PROJECT_NOT_ACTIVE":
          return NextResponse.json(
            { message: "The project is not active." },
            { status: 409 }
          );

        case "MILESTONE_NOT_APPROVED":
          return NextResponse.json(
            { message: "Client approval is required before funding." },
            { status: 409 }
          );

        case "INVALID_PAYMENT_STATUS":
          return NextResponse.json(
            { message: "This milestone cannot be funded." },
            { status: 409 }
          );
      }
    }

    console.error("Mock payment order creation failed.");

    return NextResponse.json(
      { message: "Unable to create payment order." },
      { status: 500 }
    );
  }
}