import { auth } from "@/auth";
import { redirect } from "next/navigation";
import Link from "next/link";

import CreateProjectForm from "@/components/projects/create-project-form";

export default async function NewProjectPage() {
  const session = await auth();

  // Authentication check.
  if (!session?.user?.id) {
    redirect("/login");
  }

  // Only clients can access project creation.
  if (session.user.role !== "CLIENT") {
    redirect("/freelancer/dashboard");
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
          <Link href="/client/dashboard" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-400 font-bold text-[#102B43]">
              T
            </div>

            <span className="text-xl font-bold text-[#102B43]">
              TrustLedger
            </span>
          </Link>

          <Link
            href="/client/dashboard"
            className="text-sm font-semibold text-slate-600 transition hover:text-emerald-700"
          >
            Back to Dashboard
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-6 py-12">
        <section className="mb-8">
          <p className="mb-2 text-sm font-bold uppercase tracking-wider text-emerald-600">
            Client Workspace
          </p>

          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Create a New Project
          </h1>

          <p className="mt-3 leading-7 text-slate-500">
            Describe your project, set its budget and choose a deadline.
            You can define milestones in the next stage.
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
          <CreateProjectForm />
        </section>

        <p className="mt-8 text-center text-xs leading-6 text-slate-400">
          TrustLedger uses a simulated payment gateway for demonstration
          only. No real money is processed, held, or transferred.
          TrustLedger is not a regulated escrow service.
        </p>
      </div>
    </main>
  );
}