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

type Props = {
  submissions: Submission[];
};

export default function ReviewSubmission({ submissions }: Props) {
  const router = useRouter();

  const [feedback, setFeedback] = useState("");
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleReview(
    submissionId: string,
    action: "APPROVE" | "REJECT"
  ) {
    setError("");
    setSuccess("");

    if (action === "REJECT" && feedback.trim().length < 3) {
      setError("Please provide feedback before rejecting the submission.");
      return;
    }

    setLoadingId(submissionId);

    try {
      const response = await fetch(
        `/api/submissions/${submissionId}/review`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            action,
            ...(feedback.trim() ? { feedback: feedback.trim() } : {}),
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        setError(result.message || "Unable to review submission.");
        return;
      }

      setSuccess(result.message);
      setFeedback("");
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoadingId(null);
    }
  }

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

  if (submissions.length === 0) {
    return (
      <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4">
        <p className="text-sm text-slate-500">
          No work has been submitted for this milestone yet.
        </p>
      </div>
    );
  }

  return (
    <section className="mt-5 space-y-4 border-t border-slate-100 pt-5">
      <h4 className="text-sm font-bold text-slate-800">
        Freelancer Submissions
      </h4>

      {submissions.map((submission) => (
        <article
          key={submission.id}
          className="rounded-xl border border-slate-200 bg-white p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-600">
              Submitted: {formatDate(submission.submittedAt)}
            </p>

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

          <div className="mt-4">
            <p className="text-xs font-semibold uppercase text-slate-500">
              Work Description
            </p>

            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-800">
              {submission.description}
            </p>
          </div>

          {submission.deliverableUrl && (
            <a
              href={submission.deliverableUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-block break-all text-sm font-semibold text-blue-700 underline"
            >
              Open Deliverable
            </a>
          )}

          {submission.feedback && (
            <div className="mt-4 rounded-lg bg-slate-50 p-3">
              <p className="text-xs font-bold uppercase text-slate-500">
                Client Feedback
              </p>

              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-800">
                {submission.feedback}
              </p>
            </div>
          )}

          {submission.status === "SUBMITTED" && (
            <div className="mt-5 border-t border-slate-100 pt-4">
              <label
                htmlFor={`feedback-${submission.id}`}
                className="mb-2 block text-sm font-semibold text-slate-800"
              >
                Feedback (required for rejection)
              </label>

              <textarea
                id={`feedback-${submission.id}`}
                value={feedback}
                onChange={(event) => setFeedback(event.target.value)}
                rows={3}
                maxLength={2000}
                placeholder="Share your review feedback..."
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 placeholder:font-normal outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              />

              {error && (
                <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </p>
              )}

              {success && (
                <p className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
                  {success}
                </p>
              )}

              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => handleReview(submission.id, "APPROVE")}
                  disabled={loadingId !== null}
                  className="rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loadingId === submission.id ? "Processing..." : "Approve Work"}
                </button>

                <button
                  type="button"
                  onClick={() => handleReview(submission.id, "REJECT")}
                  disabled={loadingId !== null}
                  className="rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loadingId === submission.id ? "Processing..." : "Reject Work"}
                </button>
              </div>
            </div>
          )}
        </article>
      ))}
    </section>
  );
}