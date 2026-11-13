import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ paymentId: string }> }
) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json(
        { message: "Please log in." },
        { status: 401 }
      );
    }

    if (session.user.role !== "CLIENT") {
      return NextResponse.json(
        { message: "Only clients can access checkout." },
        { status: 403 }
      );
    }

    const { paymentId } = await params;

    const payment = await prisma.payment.findFirst({
      where: {
        id: paymentId,
        milestone: {
          project: {
            clientId: session.user.id,
          },
        },
      },
      select: {
        id: true,
        razorpayOrderId: true,
        amountPaise: true,
        currency: true,
        status: true,
        milestone: {
          select: {
            id: true,
            title: true,
            workStatus: true,
            paymentStatus: true,
            project: {
              select: {
                title: true,
                status: true,
              },
            },
          },
        },
      },
    });

    if (!payment) {
      return NextResponse.json(
        { message: "Payment order not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      payment: {
        id: payment.id,
        orderId: payment.razorpayOrderId,
        amountPaise: payment.amountPaise.toString(),
        currency: payment.currency,
        status: payment.status,
      },
      milestone: payment.milestone,
      simulated: true,
    });
  } catch {
    console.error("Checkout retrieval failed.");

    return NextResponse.json(
      { message: "Unable to retrieve checkout details." },
      { status: 500 }
    );
  }
}