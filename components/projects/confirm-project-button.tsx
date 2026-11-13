"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type ConfirmProjectButtonProps = {
  projectId: string;
};

export default function ConfirmProjectButton({
  projectId,
}: ConfirmProjectButtonProps) {
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleConfirm() {
    const confirmed = window.confirm(
      "Are you sure you want to confirm this project? Milestone planning will be closed."
    );

    if (!confirmed) return;

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/projects/${projectId}/confirm`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      const result = await response.json();

      if (!response.ok) {
        setError(
          result.message || "Unable to confirm project."
        );
        return;
      }

      setSuccess("Project confirmed successfully.");

      router.refresh();
    } catch (error) {
      console.error("Project confirmation error:", error);

      setError(
        "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-8 border-t border-slate-200 pt-6">
      {error && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
        >
          {success}
        </div>
      )}

      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
        <h3 className="text-lg font-bold text-emerald-900">
          Your milestone plan is complete!
        </h3>

        <p className="mt-2 text-sm leading-6 text-emerald-800">
          You have allocated the complete project budget.
          Confirming will activate the project and close milestone
          planning.
        </p>

        <button
          type="button"
          onClick={handleConfirm}
          disabled={loading}
          className="mt-5 w-full rounded-xl bg-emerald-600 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-emerald-700 focus:outline-none focus:ring-4 focus:ring-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          {loading
            ? "Confirming Project..."
            : "Confirm Project"}
        </button>
      </div>
    </div>
  );
}