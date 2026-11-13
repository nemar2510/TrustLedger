import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const simulationSchema = z.object({
  outcome: z.enum(["SUCCESS", "FAILURE"]),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ paymentId: string }> }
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
        { message: "Only clients can process payments." },
        { status: 403 }
      );
    }

    const { paymentId } = await params;

    if (!paymentId) {
      return NextResponse.json(
        { message: "Payment ID is required." },
        { status: 400 }
      );
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { message: "Invalid JSON request." },
        { status: 400 }
      );
    }

    const validation = simulationSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { message: "Choose a valid payment outcome." },
        { status: 400 }
      );
    }

    const { outcome } = validation.data;

    const result = await prisma.$transaction(async (tx) => {
      // Lock the payment row to prevent concurrent processing.
      await tx.$queryRaw`
        SELECT "id"
        FROM "Payment"
        WHERE "id" = ${paymentId}
        FOR UPDATE
      `;

      const payment = await tx.payment.findFirst({
        where: {
          id: paymentId,
          milestone: {
            project: {
              clientId: session.user.id,
            },
          },
        },
        include: {
          milestone: {
            include: {
              project: {
                select: {
                  id: true,
                  title: true,
                  status: true,
                },
              },
            },
          },
          ledgerTransaction: true,
        },
      });

      if (!payment) {
        throw new Error("PAYMENT_NOT_FOUND");
      }

      // Repeated requests must never create duplicate ledger entries.
      if (
        payment.status === "CAPTURED" ||
        payment.status === "FAILED"
      ) {
        return {
          alreadyProcessed: true,
          status: payment.status,
          message: "This payment has already been processed.",
        };
      }

      if (
        payment.status !== "CREATED" &&
        payment.status !== "PENDING"
      ) {
        throw new Error("INVALID_PAYMENT_STATUS");
      }

      if (payment.milestone.project.status !== "ACTIVE") {
        throw new Error("PROJECT_NOT_ACTIVE");
      }

      if (payment.milestone.workStatus !== "APPROVED") {
        throw new Error("MILESTONE_NOT_APPROVED");
      }

      if (outcome === "FAILURE") {
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: "FAILED",
          },
        });

        await tx.milestone.update({
          where: { id: payment.milestoneId },
          data: {
            paymentStatus: "FAILED",
          },
        });

        await tx.auditLog.create({
          data: {
            actorId: session.user.id,
            action: "MOCK_PAYMENT_FAILED",
            entityType: "PAYMENT",
            entityId: payment.id,
            metadata: {
              milestoneId: payment.milestoneId,
              amountPaise: payment.amountPaise.toString(),
              currency: payment.currency,
              simulated: true,
            },
          },
        });

        return {
          alreadyProcessed: false,
          status: "FAILED",
          message: "Simulated payment failure recorded.",
        };
      }

      // Generate a server-side mock payment reference.
      const mockPaymentId = `mock_payment_${randomUUID()}`;

      // Capture the payment and update the milestone.
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: "CAPTURED",
          razorpayPaymentId: mockPaymentId,
          capturedAt: new Date(),
        },
      });

      await tx.milestone.update({
        where: { id: payment.milestoneId },
        data: {
          paymentStatus: "CAPTURED",
        },
      });

      // Create one ledger transaction for this payment.
      const ledgerTransaction = await tx.ledgerTransaction.create({
        data: {
          reference: `MOCK_LEDGER_${randomUUID()}`,
          paymentId: payment.id,
          type: "PAYMENT_CAPTURED",
          description: `Simulated payment captured for ${payment.milestone.title}`,
        },
      });

      // Record balanced double-entry ledger entries.
      await tx.ledgerEntry.createMany({
        data: [
          {
            transactionId: ledgerTransaction.id,
            account: "CLIENT_PAYMENT_RECEIVED",
            direction: "DEBIT",
            amountPaise: payment.amountPaise,
            currency: payment.currency,
          },
          {
            transactionId: ledgerTransaction.id,
            account: "PLATFORM_PAYMENT_TRACKING",
            direction: "CREDIT",
            amountPaise: payment.amountPaise,
            currency: payment.currency,
          },
        ],
      });

      await tx.auditLog.create({
        data: {
          actorId: session.user.id,
          action: "MOCK_PAYMENT_CAPTURED",
          entityType: "PAYMENT",
          entityId: payment.id,
          metadata: {
            projectId: payment.milestone.project.id,
            milestoneId: payment.milestoneId,
            amountPaise: payment.amountPaise.toString(),
            currency: payment.currency,
            mockPaymentId,
            ledgerTransactionId: ledgerTransaction.id,
            simulated: true,
          },
        },
      });

      return {
        alreadyProcessed: false,
        status: "CAPTURED",
        message: "Simulated payment captured and ledger recorded.",
      };
    });

    return NextResponse.json({
      message: result.message,
      status: result.status,
      alreadyProcessed: result.alreadyProcessed,
      simulated: true,
    });
  } catch (error) {
    if (error instanceof Error) {
      switch (error.message) {
        case "PAYMENT_NOT_FOUND":
          return NextResponse.json(
            { message: "Payment order not found." },
            { status: 404 }
          );

        case "INVALID_PAYMENT_STATUS":
          return NextResponse.json(
            { message: "This payment cannot be processed." },
            { status: 409 }
          );

        case "PROJECT_NOT_ACTIVE":
          return NextResponse.json(
            { message: "The project is not active." },
            { status: 409 }
          );

        case "MILESTONE_NOT_APPROVED":
          return NextResponse.json(
            { message: "The milestone must be approved before payment." },
            { status: 409 }
          );
      }
    }

    console.error("Payment simulation failed.");

    return NextResponse.json(
      { message: "Unable to process the simulated payment." },
      { status: 500 }
    );
  }
}