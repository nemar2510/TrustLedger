import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import LogoutButton from "@/components/auth/logout-button";
import PaymentHistory from "@/components/payments/payment-history";

function formatCurrency(amountInPaise: bigint) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amountInPaise) / 100);
}

function formatDate(date: Date | null) {
  if (!date) return "Not specified";

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export default async function ClientDashboard() {
  await connection();

  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  if (session.user.role !== "CLIENT") {
    redirect("/freelancer/dashboard");
  }

  const userName = session.user.name || "Client";

  const [projects, paymentRecords] = await Promise.all([
    prisma.project.findMany({
      where: {
        clientId: session.user.id,
      },
      orderBy: {
        createdAt: "desc",
      },
      select: {
        id: true,
        title: true,
        description: true,
        budgetPaise: true,
        status: true,
        deadline: true,
        createdAt: true,
      },
    }),

    prisma.payment.findMany({
      where: {
        milestone: {
          project: {
            clientId: session.user.id,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 20,
      select: {
        id: true,
        amountPaise: true,
        currency: true,
        status: true,
        razorpayOrderId: true,
        razorpayPaymentId: true,
        createdAt: true,
        capturedAt: true,
        milestone: {
          select: {
            title: true,
            project: {
              select: {
                title: true,
              },
            },
          },
        },
      },
    }),
  ]);

  const payments = paymentRecords.map((payment) => ({
    id: payment.id,
    amountPaise: payment.amountPaise.toString(),
    currency: payment.currency,
    status: payment.status,
    orderId: payment.razorpayOrderId,
    paymentId: payment.razorpayPaymentId,
    createdAt: payment.createdAt.toISOString(),
    capturedAt: payment.capturedAt?.toISOString() ?? null,
    milestone: payment.milestone,
  }));

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-400 font-bold text-[#102B43]">
              T
            </div>

            <span className="text-xl font-bold text-[#102B43]">
              TrustLedger
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-slate-600 sm:block">
              {userName}
            </span>

            <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
              CLIENT
            </span>

            <LogoutButton />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-6 py-10">
        <section className="mb-10">
          <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-emerald-600">
            Client Workspace
          </p>

          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Welcome back, {userName}!
          </h1>

          <p className="mt-3 text-slate-500">
            Manage your freelance projects, milestones and payment records
            from one organized workspace.
          </p>
        </section>

        <section className="mb-10 grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-2xl">
              +
            </div>

            <h2 className="text-lg font-bold text-slate-900">
              Create a project
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              Start a new freelance project and define its milestones.
            </p>

            <Link
              href="/client/projects/new"
              className="mt-5 inline-flex rounded-xl bg-[#102B43] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#193D5B]"
            >
              Create Project
            </Link>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-2xl">
              ◷
            </div>

            <h2 className="text-lg font-bold text-slate-900">
              Track milestones
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              Monitor project milestones and review submitted deliverables.
            </p>

            <span className="mt-5 inline-flex rounded-xl bg-slate-100 px-5 py-3 text-sm font-semibold text-slate-400">
              Coming soon
            </span>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                Your Projects
              </h2>

              <p className="mt-2 text-sm text-slate-500">
                View and manage the projects you have created.
              </p>
            </div>

            <span className="w-fit rounded-full bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-700">
              {projects.length} {projects.length === 1 ? "Project" : "Projects"}
            </span>
          </div>

          {projects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-white text-2xl shadow-sm">
                📁
              </div>

              <h3 className="font-semibold text-slate-800">
                No projects yet
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                Create your first project to get started with TrustLedger.
              </p>

              <Link
                href="/client/projects/new"
                className="mt-5 inline-flex rounded-xl bg-[#102B43] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#193D5B]"
              >
                Create Your First Project
              </Link>
            </div>
          ) : (
            <div className="grid gap-5 lg:grid-cols-2">
              {projects.map((project) => (
                <article
                  key={project.id}
                  className="rounded-xl border border-slate-200 bg-white p-6 transition hover:border-emerald-300 hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-lg font-bold text-slate-900">
                      {project.title}
                    </h3>

                    <span className="shrink-0 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                      {project.status}
                    </span>
                  </div>

                  <p className="mt-3 line-clamp-3 text-sm leading-6 text-slate-500">
                    {project.description}
                  </p>

                  <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-100 pt-5">
                    <div>
                      <p className="text-xs font-medium text-slate-400">
                        Project Budget
                      </p>

                      <p className="mt-1 text-base font-bold text-slate-900">
                        {formatCurrency(project.budgetPaise)}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs font-medium text-slate-400">
                        Deadline
                      </p>

                      <p className="mt-1 text-sm font-semibold text-slate-700">
                        {formatDate(project.deadline)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                    <p className="text-xs text-slate-400">
                      Created on {formatDate(project.createdAt)}
                    </p>

                    <Link
                      href={`/client/projects/${project.id}`}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#102B43] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#193D5B] focus:outline-none focus:ring-4 focus:ring-slate-400/30"
                    >
                      View Project
                      <span aria-hidden="true">→</span>
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <PaymentHistory payments={payments} />

        <p className="mt-10 text-center text-xs leading-6 text-slate-400">
          TrustLedger uses a simulated payment gateway for demonstration
          only. No real money is processed, held, or transferred.
          TrustLedger is not a regulated escrow service.
        </p>
      </div>
    </main>
  );
}