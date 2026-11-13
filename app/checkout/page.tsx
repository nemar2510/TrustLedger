import Link from "next/link";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { redirect, notFound } from "next/navigation";
import MockCheckout from "@/components/payments/mock-checkout";

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<{
    paymentId?: string;
  }>;
};

export default async function CheckoutPage({ searchParams }: Props) {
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
    select: {
      id: true,
    },
  });

  if (!payment) {
    notFound();
  }

  return (
    <main className="min-h-screen bg-[#F4F7FA] px-5 py-12">
      <div className="mx-auto max-w-5xl">
        <Link
          href="/client/dashboard"
          className="text-sm font-medium text-slate-500 hover:text-slate-900"
        >
          ← Back to Dashboard
        </Link>

        <h1 className="mt-5 text-3xl font-bold tracking-tight text-[#102B43]">
          Payment Checkout
        </h1>

        <p className="mt-2 text-slate-600">
          Review your milestone payment before proceeding.
        </p>

        <div className="mt-8">
          <MockCheckout paymentId={payment.id} />
        </div>
      </div>
    </main>
  );
}