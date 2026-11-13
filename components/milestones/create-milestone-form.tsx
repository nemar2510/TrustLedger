"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

type MilestoneErrors = {
  title?: string[];
  description?: string[];
  amount?: string[];
  dueDate?: string[];
};

type CreateMilestoneFormProps = {
  projectId: string;
  remainingBudgetPaise: string;
};

export default function CreateMilestoneForm({
  projectId,
  remainingBudgetPaise,
}: CreateMilestoneFormProps) {
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] =
    useState<MilestoneErrors>({});

  const remainingBudget =
    Number(remainingBudgetPaise) / 100;

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setError("");
    setFieldErrors({});
    setLoading(true);

    try {
      const milestoneData = {
        title: title.trim(),
        description: description.trim(),
        amount: amount.trim(),
        ...(dueDate
          ? {
              dueDate: new Date(dueDate).toISOString(),
            }
          : {}),
      };

      const response = await fetch(
        `/api/projects/${projectId}/milestones`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(milestoneData),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        setError(
          result.message || "Unable to create milestone."
        );

        if (result.errors) {
          setFieldErrors(result.errors);
        }

        return;
      }

      setTitle("");
      setDescription("");
      setAmount("");
      setDueDate("");

      router.refresh();
    } catch (error) {
      console.error("Milestone creation error:", error);

      setError(
        "Something went wrong. Please check your connection and try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* Milestone Title */}
      <div>
        <label
          htmlFor="milestone-title"
          className="mb-2 block text-sm font-semibold text-slate-700"
        >
          Milestone Title
        </label>

        <input
          id="milestone-title"
          type="text"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="e.g. UI/UX Design"
          minLength={3}
          maxLength={100}
          required
          disabled={loading}
          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 disabled:opacity-60"
        />

        {fieldErrors.title && (
          <p className="mt-2 text-sm text-red-600">
            {fieldErrors.title[0]}
          </p>
        )}
      </div>

      {/* Description */}
      <div>
        <label
          htmlFor="milestone-description"
          className="mb-2 block text-sm font-semibold text-slate-700"
        >
          Description
        </label>

        <textarea
          id="milestone-description"
          value={description}
          onChange={(event) =>
            setDescription(event.target.value)
          }
          placeholder="Describe the work and expected deliverables..."
          minLength={10}
          maxLength={2000}
          rows={4}
          required
          disabled={loading}
          className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 disabled:opacity-60"
        />

        <div className="mt-2 flex justify-between text-xs text-slate-400">
          <span>Minimum 10 characters</span>
          <span>{description.length}/2000</span>
        </div>

        {fieldErrors.description && (
          <p className="mt-2 text-sm text-red-600">
            {fieldErrors.description[0]}
          </p>
        )}
      </div>

      {/* Amount */}
      <div>
        <label
          htmlFor="milestone-amount"
          className="mb-2 block text-sm font-semibold text-slate-700"
        >
          Milestone Amount (INR)
        </label>

        <div className="relative">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-500">
            ₹
          </span>

          <input
            id="milestone-amount"
            type="number"
            value={amount}
            onChange={(event) =>
              setAmount(event.target.value)
            }
            placeholder="5000.00"
            min="0.01"
            max={remainingBudget}
            step="0.01"
            required
            disabled={loading}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-9 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 disabled:opacity-60"
          />
        </div>

        <p className="mt-2 text-xs text-slate-400">
          Remaining project budget: ₹
          {remainingBudget.toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}
        </p>

        {fieldErrors.amount && (
          <p className="mt-2 text-sm text-red-600">
            {fieldErrors.amount[0]}
          </p>
        )}
      </div>

      {/* Due Date */}
      <div>
        <label
          htmlFor="milestone-due-date"
          className="mb-2 block text-sm font-semibold text-slate-700"
        >
          Due Date (Optional)
        </label>

        <input
          id="milestone-due-date"
          type="datetime-local"
          value={dueDate}
          onChange={(event) =>
            setDueDate(event.target.value)
          }
          disabled={loading}
          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 disabled:opacity-60"
        />

        {fieldErrors.dueDate && (
          <p className="mt-2 text-sm text-red-600">
            {fieldErrors.dueDate[0]}
          </p>
        )}
      </div>

      {/* Submit */}
      <div className="border-t border-slate-100 pt-5">
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-[#102B43] px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-slate-900/10 transition hover:bg-[#193D5B] focus:outline-none focus:ring-4 focus:ring-slate-400/30 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? "Creating Milestone..." : "Create Milestone"}
        </button>

        <p className="mt-4 text-center text-xs text-slate-400">
          Milestone amounts are validated against your project budget on the server.
        </p>
      </div>

    </form>
  );
}