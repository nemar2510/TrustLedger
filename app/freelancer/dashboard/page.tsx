import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import Link from "next/link";

import LogoutButton from "@/components/auth/logout-button";
import SubmitMilestoneWork from "@/components/milestones/submit-milestone-work";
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

export default async function FreelancerDashboard() {
  await connection();

  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  if (session.user.role !== "FREELANCER") {
    redirect("/client/dashboard");
  }

  const userName = session.user.name || "Freelancer";

  const [projects, paymentRecords] = await Promise.all([
    prisma.project.findMany({
      where: {
        freelancerId: session.user.id,
      },
      select: {
        id: true,
        title: true,
        description: true,
        budgetPaise: true,
        status: true,
        deadline: true,
        createdAt: true,

        client: {
          select: {
            name: true,
            email: true,
          },
        },

        milestones: {
          orderBy: {
            sequence: "asc",
          },
          select: {
            id: true,
            title: true,
            sequence: true,
            amountPaise: true,
            workStatus: true,
            paymentStatus: true,
            dueDate: true,

            submissions: {
              orderBy: {
                submittedAt: "desc",
              },
              select: {
                id: true,
                description: true,
                deliverableUrl: true,
                feedback: true,
                status: true,
                submittedAt: true,
                reviewedAt: true,
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    }),

    prisma.payment.findMany({
      where: {
        milestone: {
          project: {
            freelancerId: session.user.id,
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

  const totalProjects = projects.length;

  const activeProjects = projects.filter(
    (project) => project.status === "ACTIVE"
  ).length;

  const completedProjects = projects.filter(
    (project) => project.status === "COMPLETED"
  ).length;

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

            <span className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
              FREELANCER
            </span>

            <LogoutButton />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-6 py-10">
        <section className="mb-10">
          <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-emerald-600">
            Freelancer Workspace
          </p>

          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Welcome back, {userName}!
          </h1>

          <p className="mt-3 max-w-2xl leading-7 text-slate-500">
            Manage your freelance projects, monitor milestone
            progress and track your work from one organized workspace.
          </p>
        </section>

        <section className="mb-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Total Projects
            </p>

            <p className="mt-4 text-3xl font-bold text-slate-900">
              {totalProjects}
            </p>

            <p className="mt-2 text-sm text-slate-500">
              Projects assigned to you
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Active Projects
            </p>

            <p className="mt-4 text-3xl font-bold text-emerald-700">
              {activeProjects}
            </p>

            <p className="mt-2 text-sm text-slate-500">
              Projects currently active
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Completed Projects
            </p>

            <p className="mt-4 text-3xl font-bold text-purple-700">
              {completedProjects}
            </p>

            <p className="mt-2 text-sm text-slate-500">
              Successfully completed projects
            </p>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="mb-7 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                My Assigned Projects
              </h2>

              <p className="mt-2 text-sm text-slate-500">
                Projects assigned to you by clients.
              </p>
            </div>

            <span className="w-fit rounded-full bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700">
              {totalProjects} Projects
            </span>
          </div>

          {projects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center">
              <h3 className="font-semibold text-slate-800">
                No assigned projects yet
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                Projects assigned to your freelancer account
                will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {projects.map((project) => {
                const totalMilestones = project.milestones.length;

                const completedMilestones =
                  project.milestones.filter(
                    (milestone) =>
                      milestone.workStatus === "APPROVED"
                  ).length;

                const milestonePercentage =
                  totalMilestones > 0
                    ? Math.round(
                        (completedMilestones / totalMilestones) * 100
                      )
                    : 0;

                return (
                  <article
                    key={project.id}
                    className="rounded-2xl border border-slate-200 p-6 transition hover:border-emerald-200 hover:shadow-md"
                  >
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                      <div className="min-w-0">
                        <div className="mb-3 flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              project.status === "ACTIVE"
                                ? "bg-emerald-50 text-emerald-700"
                                : project.status === "COMPLETED"
                                  ? "bg-purple-50 text-purple-700"
                                  : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {project.status}
                          </span>

                          <span className="text-xs text-slate-400">
                            Assigned Project
                          </span>
                        </div>

                        <h3 className="text-xl font-bold text-slate-900">
                          {project.title}
                        </h3>

                        <p className="mt-2 text-sm leading-6 text-slate-500">
                          {project.description}
                        </p>
                      </div>

                      <div className="shrink-0 sm:text-right">
                        <p className="text-xs text-slate-500">
                          Project Budget
                        </p>

                        <p className="mt-1 text-xl font-bold text-slate-900">
                          {formatCurrency(project.budgetPaise)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-6 rounded-xl bg-slate-50 p-4">
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Project Client
                      </p>

                      <p className="mt-2 font-semibold text-slate-800">
                        {project.client.name || "Client"}
                      </p>

                      <p className="mt-1 text-sm text-slate-500">
                        {project.client.email}
                      </p>
                    </div>

                    <div className="mt-5 grid gap-4 sm:grid-cols-3">
                      <div>
                        <p className="text-xs text-slate-500">
                          Project Deadline
                        </p>

                        <p className="mt-1 text-sm font-semibold text-slate-800">
                          {formatDate(project.deadline)}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-500">
                          Total Milestones
                        </p>

                        <p className="mt-1 text-sm font-semibold text-slate-800">
                          {totalMilestones}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-500">
                          Approved Milestones
                        </p>

                        <p className="mt-1 text-sm font-semibold text-emerald-700">
                          {completedMilestones} / {totalMilestones}
                        </p>
                      </div>
                    </div>

                    <div className="mt-6">
                      <div className="mb-2 flex justify-between text-xs font-medium text-slate-500">
                        <span>Milestone Approval Progress</span>
                        <span>{milestonePercentage}%</span>
                      </div>

                      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all"
                          style={{
                            width: `${milestonePercentage}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div className="mt-6 border-t border-slate-100 pt-5">
                      <h4 className="mb-4 text-sm font-bold text-slate-800">
                        Project Milestones
                      </h4>

                      {totalMilestones === 0 ? (
                        <p className="text-sm text-slate-500">
                          No milestones have been created yet.
                        </p>
                      ) : (
                        <div className="space-y-4">
                          {project.milestones.map((milestone) => (
                            <div
                              key={milestone.id}
                              className="rounded-xl border border-slate-100 p-4"
                            >
                              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                                <div>
                                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
                                    Milestone {milestone.sequence}
                                  </p>

                                  <p className="mt-1 font-semibold text-slate-800">
                                    {milestone.title}
                                  </p>

                                  <p className="mt-1 text-xs text-slate-500">
                                    Due: {formatDate(milestone.dueDate)}
                                  </p>
                                </div>

                                <div className="sm:text-right">
                                  <p className="font-semibold text-slate-900">
                                    {formatCurrency(milestone.amountPaise)}
                                  </p>

                                  <p className="mt-1 text-xs text-slate-500">
                                    Work: {milestone.workStatus}
                                  </p>

                                  <p className="mt-1 text-xs text-slate-500">
                                    Payment: {milestone.paymentStatus}
                                  </p>
                                </div>
                              </div>

                              <SubmitMilestoneWork
                                milestoneId={milestone.id}
                                workStatus={milestone.workStatus}
                                submissions={milestone.submissions}
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <PaymentHistory payments={payments} />

        <p className="mt-10 text-center text-xs leading-6 text-slate-400">
          TrustLedger uses a simulated payment gateway for demonstration
          only. No real money is processed, held, or transferred.
          TrustLedger is not a regulated escrow service. Project budget
          figures represent planned amounts, not funds held by TrustLedger.
        </p>
      </div>
    </main>
  );
}