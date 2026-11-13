"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Submission = {
  id: string;
  description: string;
  deliverableUrl: string | null;
  feedback: string | null;
  status: "SUBMITTED" | "APPROVED" | "REJECTED";
  submittedAt: Date;
  reviewedAt: Date | null;
};

type SubmitMilestoneWorkProps = {
  milestoneId: string;
  workStatus: string;
  submissions: Submission[];
};

export default function SubmitMilestoneWork({
  milestoneId,
  workStatus,
  submissions,
}: SubmitMilestoneWorkProps) {
  const router = useRouter();

  const [description, setDescription] = useState("");
  const [deliverableUrl, setDeliverableUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const canSubmit =
    workStatus === "NOT_STARTED" ||
    workStatus === "IN_PROGRESS" ||
    workStatus === "REJECTED";

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (description.trim().length < 10) {
      setError("Please enter at least 10 characters describing your work.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        `/api/milestones/${milestoneId}/submissions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            description: description.trim(),
            ...(deliverableUrl.trim()
              ? { deliverableUrl: deliverableUrl.trim() }
              : {}),
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        setError(result.message || "Unable to submit your work.");
        return;
      }

      setSuccess("Your work has been submitted successfully.");
      setDescription("");
      setDeliverableUrl("");

      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  // Deterministic date formatting in IST.
  // Avoids server/browser locale differences during hydration.
  function formatDate(date: Date) {
    const timestamp = new Date(date).getTime();

    if (Number.isNaN(timestamp)) {
      return "Invalid date";
    }

    const indiaDate = new Date(timestamp + 330 * 60 * 1000);

    const months = [
      "Jan", "Feb", "Mar", "Apr",
      "May", "Jun", "Jul", "Aug",
      "Sep", "Oct", "Nov", "Dec",
    ];

    const day = indiaDate.getUTCDate();
    const month = months[indiaDate.getUTCMonth()];
    const year = indiaDate.getUTCFullYear();

    const hours = indiaDate.getUTCHours();
    const minutes = String(indiaDate.getUTCMinutes()).padStart(2, "0");

    const hour12 = hours % 12 || 12;
    const period = hours >= 12 ? "PM" : "AM";

    return `${day} ${month} ${year}, ${hour12}:${minutes} ${period}`;
  }

  return (
    <div className="mt-4 border-t border-slate-100 pt-4">
      <h5 className="text-sm font-bold text-slate-800">
        Work Submission
      </h5>

      {submissions.length > 0 && (
        <div className="mt-3 space-y-3">
          {submissions.map((submission) => (
            <div
              key={submission.id}
              className="rounded-lg bg-slate-50 p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-600">
                  Submitted: {formatDate(submission.submittedAt)}
                </span>

                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    submission.status === "APPROVED"
                      ? "bg-emerald-100 text-emerald-700"
                      : submission.status === "REJECTED"
                        ? "bg-red-100 text-red-700"
                        : "bg-amber-100 text-amber-700"
                  }`}
                >
                  {submission.status}
                </span>
              </div>

              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">
                {submission.description}
              </p>

              {submission.deliverableUrl && (
                <a
                  href={submission.deliverableUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-block break-all text-sm font-medium text-blue-700 underline"
                >
                  View Deliverable
                </a>
              )}

              {submission.feedback && (
                <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Client Feedback
                  </p>

                  <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">
                    {submission.feedback}
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {workStatus === "SUBMITTED" && (
        <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          Your submission is awaiting client review.
        </p>
      )}

      {workStatus === "APPROVED" && (
        <p className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
          This milestone has been approved by the client.
        </p>
      )}

      {canSubmit && (
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label
              htmlFor={`description-${milestoneId}`}
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Describe your completed work
            </label>

            <textarea
              id={`description-${milestoneId}`}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Explain what you completed for this milestone..."
              rows={4}
              maxLength={3000}
              required
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
            />
          </div>

          <div>
            <label
              htmlFor={`url-${milestoneId}`}
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Deliverable URL (optional)
            </label>

            <input
              id={`url-${milestoneId}`}
              type="url"
              value={deliverableUrl}
              onChange={(event) => setDeliverableUrl(event.target.value)}
              placeholder="https://github.com/your-project"
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
            />
          </div>

          {error && (
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}

          {success && (
            <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
              {success}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-[#102B43] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#183D5B] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Submitting..." : "Submit Work"}
          </button>
        </form>
      )}

      {!canSubmit &&
        workStatus !== "SUBMITTED" &&
        workStatus !== "APPROVED" && (
          <p className="mt-3 text-sm text-slate-500">
            Submission is currently unavailable.
          </p>
        )}
    </div>
  );
}