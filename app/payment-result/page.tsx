import Link from "next/link";
import { redirect, notFound } from "next/navigation";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<{
    paymentId?: string;
  }>;
};

export default async function PaymentResultPage({
  searchParams,
}: Props) {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  if (session.user.role !== "CLIENT") {
    redirect("/freelancer/dashboard");
  }

  const { paymentId } = await searchParams;

  if (!paymentId) {
    redirect("/client/dashboard");
  }

  const payment = await prisma.payment.findFirst({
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
              title: true,
            },
          },
        },
      },
      ledgerTransaction: {
        select: {
          id: true,
          reference: true,
          entries: {
            select: {
              account: true,
              direction: true,
              amountPaise: true,
              currency: true,
            },
          },
        },
      },
    },
  });

  if (!payment) {
    notFound();
  }

  const successful = payment.status === "CAPTURED";
  const failed = payment.status === "FAILED";

  const amount = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: payment.currency,
  }).format(Number(payment.amountPaise) / 100);

  return (
    <main className="min-h-screen bg-[#F4F7FA] px-5 py-14">
      <div className="mx-auto max-w-2xl">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm sm:p-10">
          <div
            className={`flex h-16 w-16 items-center justify-center rounded-full text-3xl font-bold ${
              successful
                ? "bg-emerald-100 text-emerald-700"
                : failed
                  ? "bg-red-100 text-red-700"
                  : "bg-amber-100 text-amber-700"
            }`}
          >
            {successful ? "✓" : failed ? "!" : "…"}
          </div>

          <p className="mt-6 text-sm font-bold uppercase tracking-wider text-slate-500">
            TrustLedger · Payment Result
          </p>

          <h1 className="mt-2 text-3xl font-bold text-[#102B43]">
            {successful
              ? "Payment Successful"
              : failed
                ? "Payment Failed"
                : "Payment Pending"}
          </h1>

          <p className="mt-2 text-slate-600">
            {successful
              ? "The simulated payment was recorded successfully."
              : failed
                ? "The simulated payment was marked as failed."
                : "The payment has not reached a final status."}
          </p>

          <div className="mt-8 rounded-xl bg-slate-50 p-6">
            <p className="text-sm text-slate-500">Payment amount</p>
            <p className="mt-2 text-3xl font-bold text-slate-950">
              {amount}
            </p>

            <div className="mt-5 space-y-3 border-t border-slate-200 pt-5 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Project</span>
                <span className="text-right font-medium text-slate-900">
                  {payment.milestone.project.title}
                </span>
              </div>

              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Milestone</span>
                <span className="text-right font-medium text-slate-900">
                  {payment.milestone.title}
                </span>
              </div>

              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Payment status</span>
                <span className="font-semibold text-slate-900">
                  {payment.status}
                </span>
              </div>

              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Order reference</span>
                <span className="max-w-[60%] break-all text-right font-medium text-slate-900">
                  {payment.razorpayOrderId}
                </span>
              </div>
            </div>
          </div>

          {successful && payment.ledgerTransaction && (
            <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-5">
              <h2 className="font-bold text-emerald-900">
                Internal Ledger Recorded
              </h2>

              <p className="mt-2 break-all text-sm text-emerald-800">
                Reference: {payment.ledgerTransaction.reference}
              </p>

              <p className="mt-2 text-sm text-emerald-800">
                {payment.ledgerTransaction.entries.length} ledger entries
                recorded.
              </p>
            </div>
          )}

          <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4">
            <p className="text-sm leading-6 text-amber-900">
              Demonstration only: this is a simulated payment. No real money
              was processed or transferred. TrustLedger is not a regulated
              escrow service, and this does not represent a freelancer payout.
            </p>
          </div>

          <Link
            href="/client/dashboard"
            className="mt-8 block rounded-xl bg-[#102B43] px-5 py-3 text-center font-semibold text-white transition hover:bg-[#183D5B]"
          >
            Return to Client Dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}