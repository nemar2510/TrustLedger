import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";

import CreateMilestoneForm from "@/components/milestones/create-milestone-form";
import ConfirmProjectButton from "@/components/projects/confirm-project-button";
import AssignFreelancerForm from "@/components/projects/assign-freelancer-form";
import ReviewSubmission from "@/components/submissions/review-submission";
import FundMilestoneButton from "@/components/payments/fund-milestone-button";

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
    month: "long",
    year: "numeric",
  }).format(date);
}

export default async function ProjectDetailsPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  await connection();

  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  if (session.user.role !== "CLIENT") {
    redirect("/freelancer/dashboard");
  }

  const { projectId } = await params;

  const project = await prisma.project.findFirst({
    where: {
      id: projectId,
      clientId: session.user.id,
    },
    select: {
      id: true,
      title: true,
      description: true,
      budgetPaise: true,
      status: true,
      deadline: true,
      createdAt: true,
      updatedAt: true,

      freelancer: {
        select: {
          id: true,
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
          description: true,
          amountPaise: true,
          sequence: true,
          dueDate: true,
          paymentStatus: true,
          workStatus: true,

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
  });

  if (!project) {
    notFound();
  }

  const userName = session.user.name || "Client";

  const allocatedBudgetPaise = project.milestones.reduce(
    (total, milestone) => total + milestone.amountPaise,
    BigInt(0)
  );

  const remainingBudgetPaise =
    project.budgetPaise - allocatedBudgetPaise;

  const allocationPercentage =
    project.budgetPaise > BigInt(0)
      ? Number(
          (allocatedBudgetPaise * BigInt(10000)) /
            project.budgetPaise
        ) / 100
      : 0;

  const canConfirmProject =
    project.status === "DRAFT" &&
    project.milestones.length > 0 &&
    allocatedBudgetPaise === project.budgetPaise;

  const pendingSubmissions = project.milestones.reduce(
    (total, milestone) =>
      total +
      milestone.submissions.filter(
        (submission) => submission.status === "SUBMITTED"
      ).length,
    0
  );

  return (
    <main className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <Link
            href="/client/dashboard"
            className="flex items-center gap-3"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-400 font-bold text-[#102B43]">
              T
            </div>

            <span className="text-xl font-bold text-[#102B43]">
              TrustLedger
            </span>
          </Link>

          <div className="flex items-center gap-4">
            <span className="hidden text-sm text-slate-600 sm:block">
              {userName}
            </span>

            <Link
              href="/client/dashboard"
              className="text-sm font-semibold text-slate-600 transition hover:text-emerald-700"
            >
              Back to Dashboard
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-6 py-10">
        {/* Breadcrumb */}
        <div className="mb-8 text-sm text-slate-500">
          <Link
            href="/client/dashboard"
            className="transition hover:text-emerald-700"
          >
            Dashboard
          </Link>

          <span className="mx-2">/</span>

          <span className="font-medium text-slate-800">
            Project Details
          </span>
        </div>

        {/* Project Information */}
        <section className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
          <div>
            <p className="mb-2 text-sm font-bold uppercase tracking-wider text-emerald-600">
              Client Workspace
            </p>

            <h1 className="text-3xl font-bold tracking-tight text-slate-900">
              {project.title}
            </h1>

            <p className="mt-3 max-w-3xl leading-7 text-slate-500">
              {project.description}
            </p>
          </div>

          <span
            className={`w-fit rounded-full px-4 py-2 text-sm font-semibold ${
              project.status === "ACTIVE"
                ? "bg-emerald-50 text-emerald-700"
                : "bg-amber-50 text-amber-700"
            }`}
          >
            {project.status}
          </span>
        </section>

        {/* Project Overview */}
        <section className="mb-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">Total Budget</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {formatCurrency(project.budgetPaise)}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">Project Deadline</p>
            <p className="mt-2 text-lg font-bold text-slate-900">
              {formatDate(project.deadline)}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">Total Milestones</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {project.milestones.length}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">Created On</p>
            <p className="mt-2 text-lg font-bold text-slate-900">
              {formatDate(project.createdAt)}
            </p>
          </div>
        </section>

        {/* Freelancer Assignment */}
        <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-600">
              Project Team
            </p>

            <h2 className="mt-2 text-xl font-bold text-slate-900">
              Freelancer Assignment
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Manage the freelancer responsible for completing this project.
            </p>
          </div>

          {project.freelancer ? (
            <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                    Assigned Freelancer
                  </p>

                  <h3 className="mt-2 text-xl font-bold text-emerald-950">
                    {project.freelancer.name || "Freelancer"}
                  </h3>

                  <p className="mt-1 text-sm text-emerald-800">
                    {project.freelancer.email}
                  </p>
                </div>

                <span className="w-fit rounded-full bg-emerald-600 px-4 py-2 text-xs font-bold text-white">
                  ASSIGNED
                </span>
              </div>

              <div className="mt-5 border-t border-emerald-200 pt-4">
                <p className="text-sm leading-6 text-emerald-800">
                  This freelancer is assigned to your project.
                  The assignment cannot be changed in Version 1.0.
                </p>
              </div>
            </div>
          ) : project.status === "ACTIVE" ? (
            <AssignFreelancerForm projectId={project.id} />
          ) : (
            <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6">
              <h3 className="font-semibold text-slate-800">
                Freelancer assignment is not available yet
              </h3>

              <p className="mt-2 text-sm leading-6 text-slate-500">
                Complete your milestone plan and confirm the project
                before assigning a freelancer.
              </p>
            </div>
          )}
        </section>

        {/* Project Milestones */}
        <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                Project Milestones
              </h2>

              <p className="mt-2 text-sm text-slate-500">
                Break your project into smaller, trackable stages.
              </p>
            </div>

            <span className="rounded-full bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700">
              {project.milestones.length} Milestones
            </span>
          </div>

          {/* Budget Allocation Summary */}
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl bg-slate-50 p-5">
              <p className="text-sm text-slate-500">Project Budget</p>
              <p className="mt-2 text-xl font-bold text-slate-900">
                {formatCurrency(project.budgetPaise)}
              </p>
            </div>

            <div className="rounded-xl bg-emerald-50 p-5">
              <p className="text-sm text-emerald-700">
                Allocated Budget
              </p>
              <p className="mt-2 text-xl font-bold text-emerald-800">
                {formatCurrency(allocatedBudgetPaise)}
              </p>
            </div>

            <div className="rounded-xl bg-blue-50 p-5">
              <p className="text-sm text-blue-700">
                Remaining Budget
              </p>
              <p className="mt-2 text-xl font-bold text-blue-800">
                {formatCurrency(remainingBudgetPaise)}
              </p>
            </div>
          </div>

          {/* Budget Allocation Progress */}
          <div className="mt-5">
            <div className="mb-2 flex justify-between text-xs font-medium text-slate-500">
              <span>Budget allocated</span>
              <span>{allocationPercentage.toFixed(2)}%</span>
            </div>

            <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{
                  width: `${Math.min(100, allocationPercentage)}%`,
                }}
              />
            </div>
          </div>

          {/* Pending Submission Summary */}
          {project.status === "ACTIVE" && (
            <div className="mt-6 rounded-xl border border-blue-100 bg-blue-50 p-5">
              <p className="text-sm font-semibold text-blue-900">
                Submission Review
              </p>

              <p className="mt-1 text-sm text-blue-800">
                {pendingSubmissions === 0
                  ? "There are no submissions waiting for your review."
                  : `${pendingSubmissions} submission${pendingSubmissions === 1 ? "" : "s"} waiting for your review.`}
              </p>
            </div>
          )}

          {/* Create Milestone Form */}
          {project.status === "DRAFT" &&
            remainingBudgetPaise > BigInt(0) && (
              <div className="mt-8 rounded-2xl border border-emerald-100 bg-emerald-50/40 p-6">
                <div className="mb-6">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-600">
                    Project Planning
                  </p>

                  <h3 className="mt-2 text-lg font-bold text-slate-900">
                    Create a New Milestone
                  </h3>

                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    Define a deliverable, assign its budget and set
                    an optional deadline.
                  </p>
                </div>

                <CreateMilestoneForm
                  projectId={project.id}
                  remainingBudgetPaise={remainingBudgetPaise.toString()}
                />
              </div>
            )}

          {/* Confirm Project */}
          {canConfirmProject && (
            <ConfirmProjectButton projectId={project.id} />
          )}

          {/* Project State Messages */}
          {project.status !== "DRAFT" && (
            <div className="mt-8 rounded-xl border border-slate-200 bg-slate-50 p-5">
              <p className="font-semibold text-slate-800">
                Milestone planning is closed
              </p>

              <p className="mt-2 text-sm leading-6 text-slate-500">
                New milestones cannot be added because this project
                is no longer in draft status.
              </p>
            </div>
          )}

          {project.status === "DRAFT" &&
            remainingBudgetPaise === BigInt(0) && (
              <div className="mt-8 rounded-xl border border-emerald-200 bg-emerald-50 p-5">
                <p className="font-semibold text-emerald-800">
                  Project budget fully allocated
                </p>

                <p className="mt-2 text-sm leading-6 text-emerald-700">
                  The entire project budget has been allocated to
                  milestones. You can now confirm your project.
                </p>
              </div>
            )}

          {/* Existing Milestones */}
          {project.milestones.length === 0 ? (
            <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-white text-2xl shadow-sm">
                ◷
              </div>

              <h3 className="font-semibold text-slate-800">
                No milestones created yet
              </h3>

              <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-500">
                Start by creating your first milestone using the
                form above. You can divide the project into smaller
                deliverables and allocate a budget to each one.
              </p>
            </div>
          ) : (
            <div className="mt-8">
              <h3 className="mb-5 text-lg font-bold text-slate-900">
                Created Milestones
              </h3>

              <div className="space-y-4">
                {project.milestones.map((milestone) => (
                  <article
                    key={milestone.id}
                    className="rounded-xl border border-slate-200 p-5"
                  >
                    <div className="flex flex-col justify-between gap-3 sm:flex-row">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
                          Milestone {milestone.sequence}
                        </p>

                        <h3 className="mt-2 font-bold text-slate-900">
                          {milestone.title}
                        </h3>

                        <p className="mt-2 text-sm leading-6 text-slate-500">
                          {milestone.description}
                        </p>
                      </div>

                      <p className="shrink-0 font-bold text-slate-900">
                        {formatCurrency(milestone.amountPaise)}
                      </p>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-3 border-t border-slate-100 pt-4 text-xs text-slate-500">
                      <span>
                        Payment: {milestone.paymentStatus}
                      </span>

                      <span>
                        Work: {milestone.workStatus}
                      </span>

                      <span>
                        Due: {formatDate(milestone.dueDate)}
                      </span>
                    </div>

                    {/* Fund Milestone */}
                    {project.status === "ACTIVE" && (
                      <FundMilestoneButton
                        milestoneId={milestone.id}
                        paymentStatus={milestone.paymentStatus}
                        workStatus={milestone.workStatus}
                        amountPaise={milestone.amountPaise.toString()}
                      />
                    )}

                    {/* Freelancer Submission Review */}
                    {milestone.submissions.length > 0 && (
                      <div className="mt-6 border-t border-slate-100 pt-5">
                        <h4 className="mb-4 text-sm font-bold text-slate-900">
                          Freelancer Submissions
                        </h4>

                        <ReviewSubmission
                          submissions={milestone.submissions}
                        />
                      </div>
                    )}

                    {milestone.submissions.length === 0 && (
                      <div className="mt-5 rounded-lg bg-slate-50 p-4">
                        <p className="text-sm text-slate-500">
                          No work has been submitted for this milestone yet.
                        </p>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Simulated Payment Disclaimer */}
        <p className="mt-10 text-center text-xs leading-6 text-slate-400">
          TrustLedger uses a simulated payment gateway for academic
          demonstration. No real money is processed or transferred.
          TrustLedger is not a regulated escrow service.
        </p>
      </div>
    </main>
  );
}