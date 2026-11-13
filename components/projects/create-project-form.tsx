"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

type ProjectErrors = {
  title?: string[];
  description?: string[];
  budget?: string[];
  deadline?: string[];
};

type MilestoneSuggestion = {
  title: string;
  description: string;
  amountRupees: number;
  sequence: number;
  estimatedDays: number;
};

export default function CreateProjectForm() {
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [budget, setBudget] = useState("");
  const [deadline, setDeadline] = useState("");

  const [loading, setLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);

  const [error, setError] = useState("");
  const [aiError, setAiError] = useState("");

  const [fieldErrors, setFieldErrors] = useState<ProjectErrors>({});
  const [suggestions, setSuggestions] = useState<MilestoneSuggestion[]>([]);

  function clearSuggestions() {
    setSuggestions([]);
    setAiError("");
  }

  async function generateMilestones() {
    setAiError("");
    setError("");
    setSuggestions([]);

    if (title.trim().length < 3) {
      setAiError("Enter a project title containing at least 3 characters.");
      return;
    }

    if (description.trim().length < 20) {
      setAiError("Enter at least 20 characters in the project description.");
      return;
    }

    const budgetValue = Number(budget);

    if (
      !Number.isFinite(budgetValue) ||
      budgetValue <= 0 ||
      !/^\d{1,9}(\.\d{1,2})?$/.test(budget.trim())
    ) {
      setAiError("Enter a valid project budget.");
      return;
    }

    setAiLoading(true);

    try {
      const response = await fetch("/api/ai/milestones", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          budget: budget.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setAiError(result.message || "Unable to generate milestones.");
        return;
      }

      setSuggestions(result.suggestions || []);

      if (!result.suggestions?.length) {
        setAiError("AI did not return any milestones. Please try again.");
      }
    } catch {
      setAiError("Unable to connect to the AI service. Please try again.");
    } finally {
      setAiLoading(false);
    }
  }

  function updateSuggestion(
    index: number,
    field: keyof MilestoneSuggestion,
    value: string
  ) {
    setSuggestions((current) =>
      current.map((milestone, currentIndex) => {
        if (currentIndex !== index) return milestone;

        if (field === "amountRupees" || field === "estimatedDays") {
          return {
            ...milestone,
            [field]: value === "" ? 0 : Number(value),
          };
        }

        return {
          ...milestone,
          [field]: value,
        };
      })
    );
  }

  const suggestedTotalPaise = suggestions.reduce(
    (total, milestone) =>
      total + Math.round(milestone.amountRupees * 100),
    0
  );

  const enteredBudgetPaise = Math.round(Number(budget) * 100);

  const suggestionsMatchBudget =
    suggestions.length >= 2 &&
    suggestedTotalPaise === enteredBudgetPaise &&
    suggestions.every(
      (milestone) =>
        milestone.title.trim().length >= 3 &&
        milestone.title.trim().length <= 100 &&
        milestone.description.trim().length >= 10 &&
        milestone.description.trim().length <= 500 &&
        Number.isSafeInteger(milestone.amountRupees * 100) &&
        milestone.amountRupees > 0 &&
        Number.isInteger(milestone.estimatedDays) &&
        milestone.estimatedDays > 0
    );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setFieldErrors({});

    // Validate an optional deadline at submission time.
    if (deadline) {
      const selectedDeadline = new Date(deadline);

      if (
        Number.isNaN(selectedDeadline.getTime()) ||
        selectedDeadline.getTime() <= Date.now()
      ) {
        setFieldErrors({
          deadline: ["Please select a future project deadline."],
        });
        return;
      }
    }

    if (suggestions.length > 0 && !suggestionsMatchBudget) {
      setError(
        "Your milestone suggestions must have valid details and their total must equal the project budget."
      );
      return;
    }

    setLoading(true);

    try {
      const projectData = {
        title: title.trim(),
        description: description.trim(),
        budget: budget.trim(),

        ...(deadline
          ? { deadline: new Date(deadline).toISOString() }
          : {}),

        // Send only client-reviewed milestone suggestions.
        ...(suggestions.length > 0
          ? {
              milestones: suggestions.map((milestone, index) => ({
                title: milestone.title.trim(),
                description: milestone.description.trim(),
                amountRupees: milestone.amountRupees,
                sequence: index + 1,
                estimatedDays: milestone.estimatedDays,
              })),
            }
          : {}),
      };

      const response = await fetch("/api/projects", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(projectData),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.message || "Unable to create project.");

        if (result.errors) {
          setFieldErrors(result.errors);
        }

        return;
      }

      router.push("/client/dashboard");
      router.refresh();
    } catch (error) {
      console.error("Project creation error:", error);

      setError(
        "Something went wrong. Please check your connection and try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <div>
        <label
          htmlFor="title"
          className="mb-2 block text-sm font-semibold text-slate-700"
        >
          Project Title
        </label>

        <input
          id="title"
          type="text"
          value={title}
          onChange={(event) => {
            setTitle(event.target.value);
            clearSuggestions();
          }}
          placeholder="e.g. Business Website Development"
          minLength={3}
          maxLength={100}
          required
          disabled={loading || aiLoading}
          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 disabled:opacity-60"
        />

        {fieldErrors.title && (
          <p className="mt-2 text-sm text-red-600">
            {fieldErrors.title[0]}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="description"
          className="mb-2 block text-sm font-semibold text-slate-700"
        >
          Project Description
        </label>

        <textarea
          id="description"
          value={description}
          onChange={(event) => {
            setDescription(event.target.value);
            clearSuggestions();
          }}
          placeholder="Describe your project requirements, expected work and deliverables..."
          minLength={10}
          maxLength={2000}
          rows={6}
          required
          disabled={loading || aiLoading}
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

      <div>
        <label
          htmlFor="budget"
          className="mb-2 block text-sm font-semibold text-slate-700"
        >
          Project Budget (INR)
        </label>

        <div className="relative">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-500">
            ₹
          </span>

          <input
            id="budget"
            type="number"
            value={budget}
            onChange={(event) => {
              setBudget(event.target.value);
              clearSuggestions();
            }}
            placeholder="25000.00"
            min="0.01"
            max="100000000"
            step="0.01"
            required
            disabled={loading || aiLoading}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-9 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 disabled:opacity-60"
          />
        </div>

        <p className="mt-2 text-xs text-slate-400">
          Enter the total project budget in Indian Rupees.
        </p>

        {fieldErrors.budget && (
          <p className="mt-2 text-sm text-red-600">
            {fieldErrors.budget[0]}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="deadline"
          className="mb-2 block text-sm font-semibold text-slate-700"
        >
          Project Deadline (Optional)
        </label>

        <input
          id="deadline"
          type="datetime-local"
          value={deadline}
          onChange={(event) => setDeadline(event.target.value)}
          disabled={loading || aiLoading}
          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 disabled:opacity-60"
        />

        {fieldErrors.deadline && (
          <p className="mt-2 text-sm text-red-600">
            {fieldErrors.deadline[0]}
          </p>
        )}
      </div>

      {/* AI Milestone Suggestions */}
      <section className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
            Powered by Google Gemini
          </p>

          <h3 className="mt-2 text-lg font-bold text-slate-900">
            AI Milestone Planner
          </h3>

          <p className="mt-2 text-sm leading-6 text-slate-600">
            Generate a suggested project breakdown based on your
            project requirements and budget. Review and edit every
            suggestion before creating your project.
          </p>
        </div>

        <button
          type="button"
          onClick={generateMilestones}
          disabled={loading || aiLoading}
          className="mt-5 w-full rounded-xl border border-emerald-300 bg-white px-5 py-3 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {aiLoading
            ? "Gemini is Planning Your Milestones..."
            : suggestions.length > 0
              ? "Regenerate AI Milestones"
              : "Generate AI Milestones"}
        </button>

        {aiError && (
          <p
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            {aiError}
          </p>
        )}

        {suggestions.length > 0 && (
          <div className="mt-6 space-y-5">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <h4 className="font-bold text-slate-900">
                Review Your Suggested Milestones
              </h4>

              <span className="text-sm text-slate-600">
                {suggestions.length} suggestions
              </span>
            </div>

            {suggestions.map((milestone, index) => (
              <article
                key={index}
                className="rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                    Milestone {index + 1}
                  </span>

                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                    {milestone.estimatedDays} days
                  </span>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-700">
                      Milestone Title
                    </label>

                    <input
                      value={milestone.title}
                      onChange={(event) =>
                        updateSuggestion(index, "title", event.target.value)
                      }
                      maxLength={100}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-700">
                      Description
                    </label>

                    <textarea
                      value={milestone.description}
                      onChange={(event) =>
                        updateSuggestion(
                          index,
                          "description",
                          event.target.value
                        )
                      }
                      maxLength={500}
                      rows={3}
                      className="w-full resize-y rounded-lg border border-slate-200 px-3 py-2.5 text-sm leading-6 text-slate-900 outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-sm font-semibold text-slate-700">
                        Amount (₹)
                      </label>

                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={milestone.amountRupees}
                        onChange={(event) =>
                          updateSuggestion(
                            index,
                            "amountRupees",
                            event.target.value
                          )
                        }
                        className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold text-slate-700">
                        Estimated Days
                      </label>

                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={milestone.estimatedDays}
                        onChange={(event) =>
                          updateSuggestion(
                            index,
                            "estimatedDays",
                            event.target.value
                          )
                        }
                        className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>
                </div>
              </article>
            ))}

            <div
              className={`rounded-xl p-4 ${
                suggestionsMatchBudget
                  ? "bg-emerald-100 text-emerald-900"
                  : "bg-amber-100 text-amber-900"
              }`}
            >
              <div className="flex justify-between gap-3 text-sm font-semibold">
                <span>Suggested milestone total</span>

                <span>
                  ₹{(suggestedTotalPaise / 100).toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              </div>

              <p className="mt-2 text-xs">
                {suggestionsMatchBudget
                  ? "Budget allocation matches your project budget."
                  : "Adjust the milestone amounts so their total exactly matches the project budget."}
              </p>
            </div>
          </div>
        )}

        <p className="mt-4 text-xs leading-5 text-slate-500">
          AI suggestions are drafts only. You remain responsible for
          reviewing and confirming the milestone plan.
        </p>
      </section>

      <div className="border-t border-slate-100 pt-6">
        <button
          type="submit"
          disabled={loading || aiLoading}
          className="w-full rounded-xl bg-[#102B43] px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-slate-900/10 transition hover:bg-[#193D5B] focus:outline-none focus:ring-4 focus:ring-slate-400/30 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? "Creating Project..." : "Create Project"}
        </button>

        <p className="mt-4 text-center text-xs text-slate-400">
          Your project and confirmed milestones will be saved together.
          AI suggestions must be reviewed before project creation.
        </p>
      </div>
    </form>
  );
}