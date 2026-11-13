"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Freelancer = {
  id: string;
  name: string | null;
};

type AssignFreelancerFormProps = {
  projectId: string;
};

export default function AssignFreelancerForm({
  projectId,
}: AssignFreelancerFormProps) {
  const router = useRouter();

  const [freelancers, setFreelancers] = useState<Freelancer[]>([]);
  const [selectedFreelancerId, setSelectedFreelancerId] =
    useState("");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Retrieve available freelancers from the backend.
  useEffect(() => {
    let isMounted = true;

    async function fetchFreelancers() {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(
          `/api/projects/${projectId}/freelancer`
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            result.message || "Unable to load freelancers."
          );
        }

        if (isMounted) {
          setFreelancers(result.freelancers || []);
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err instanceof Error
              ? err.message
              : "Something went wrong while loading freelancers."
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    fetchFreelancers();

    return () => {
      isMounted = false;
    };
  }, [projectId]);

  // Assign the selected freelancer.
  async function handleAssignment() {
    if (!selectedFreelancerId) {
      setError("Please select a freelancer first.");
      return;
    }

    const selectedFreelancer = freelancers.find(
      (freelancer) => freelancer.id === selectedFreelancerId
    );

    if (!selectedFreelancer) {
      setError("Please select a valid freelancer.");
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to assign ${
        selectedFreelancer.name || "this freelancer"
      } to this project?`
    );

    if (!confirmed) return;

    try {
      setSubmitting(true);
      setError("");
      setSuccess("");

      const response = await fetch(
        `/api/projects/${projectId}/freelancer`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            freelancerId: selectedFreelancerId,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "Unable to assign freelancer."
        );
      }

      setSuccess("Freelancer assigned successfully!");

      // Refresh server-rendered project details.
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mt-5 rounded-2xl border border-emerald-100 bg-emerald-50/40 p-6">

      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-emerald-600">
          Team Management
        </p>

        <h3 className="mt-2 text-lg font-bold text-slate-900">
          Assign a Freelancer
        </h3>

        <p className="mt-2 text-sm leading-6 text-slate-500">
          Select a registered freelancer to work on this project.
          Once assigned, the selection cannot be changed.
        </p>
      </div>

      {/* Loading State */}
      {loading && (
        <div
          role="status"
          className="mt-6 rounded-xl bg-white p-5 text-sm text-slate-500"
        >
          Loading available freelancers...
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* Success Message */}
      {success && (
        <div
          role="status"
          className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
        >
          {success}
        </div>
      )}

      {/* Freelancer Selection */}
      {!loading && freelancers.length > 0 && (
        <div className="mt-6">

          <label
            htmlFor="freelancer"
            className="mb-2 block text-sm font-semibold text-slate-700"
          >
            Select Freelancer
          </label>

          <select
            id="freelancer"
            value={selectedFreelancerId}
            onChange={(event) => {
              setSelectedFreelancerId(event.target.value);
              setError("");
            }}
            disabled={submitting}
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <option value="">
              Choose a freelancer
            </option>

            {freelancers.map((freelancer) => (
              <option
                key={freelancer.id}
                value={freelancer.id}
              >
                {freelancer.name || "Unnamed Freelancer"}
              </option>
            ))}
          </select>

          <p className="mt-2 text-xs text-slate-500">
            {freelancers.length} registered freelancer(s) available.
          </p>

          <button
            type="button"
            onClick={handleAssignment}
            disabled={!selectedFreelancerId || submitting}
            className="mt-5 w-full rounded-xl bg-emerald-600 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-emerald-700 focus:outline-none focus:ring-4 focus:ring-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            {submitting
              ? "Assigning Freelancer..."
              : "Assign Freelancer"}
          </button>
        </div>
      )}

      {/* Empty State */}
      {!loading && freelancers.length === 0 && !error && (
        <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center">
          <h4 className="font-semibold text-slate-800">
            No freelancers available
          </h4>

          <p className="mt-2 text-sm text-slate-500">
            There are currently no registered freelancers
            available for assignment.
          </p>
        </div>
      )}

    </div>
  );
}