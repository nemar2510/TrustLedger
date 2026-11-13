"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type UserRole = "CLIENT" | "FREELANCER";

export default function RegisterPage() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("CLIENT");

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setError("");

    if (name.trim().length < 2) {
      setError("Please enter your full name.");
      return;
    }

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name,
          email,
          password,
          role,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(
          data.message || "Registration failed. Please try again."
        );
        return;
      }

      router.push("/login?registered=true");
    } catch {
      setError(
        "Unable to connect to the server. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f6f8fb] px-5 py-10">
      <div className="mx-auto flex min-h-[85vh] max-w-6xl items-center justify-center">

        <div className="grid w-full overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-200/50 md:grid-cols-2">

          {/* Left branding section */}

          <section className="relative hidden flex-col justify-between overflow-hidden bg-[#102a43] p-12 text-white md:flex">

            <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-emerald-400/10 blur-3xl" />

            <div className="relative z-10">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-400 text-xl font-bold text-[#102a43]">
                  T
                </div>

                <span className="text-2xl font-semibold tracking-tight">
                  TrustLedger
                </span>
              </div>

              <div className="mt-24 max-w-md">
                <p className="mb-5 text-sm font-semibold uppercase tracking-[0.2em] text-emerald-300">
                  Work with confidence
                </p>

                <h1 className="text-4xl font-semibold leading-tight tracking-tight">
                  Better projects.
                  <br />
                  Clear milestones.
                  <br />
                  Trusted progress.
                </h1>

                <p className="mt-6 leading-7 text-slate-300">
                  Manage freelance projects, track milestone
                  progress and maintain transparent payment
                  records in one organized workspace.
                </p>
              </div>
            </div>

            <div className="relative z-10 border-t border-white/10 pt-6">
              <p className="text-sm text-slate-400">
                A smarter way to manage freelance collaboration.
              </p>
            </div>
          </section>

          {/* Registration form */}

          <section className="px-7 py-10 sm:px-12 sm:py-14">

            <div className="mx-auto max-w-md">

              <div className="mb-9 md:hidden">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#102a43] text-lg font-bold text-white">
                    T
                  </div>

                  <span className="text-xl font-bold text-[#102a43]">
                    TrustLedger
                  </span>
                </div>
              </div>

              <div className="mb-8">
                <p className="mb-2 text-sm font-semibold text-emerald-600">
                  CREATE YOUR ACCOUNT
                </p>

                <h2 className="text-3xl font-bold tracking-tight text-slate-900">
                  Get started
                </h2>

                <p className="mt-2 text-sm leading-6 text-slate-500">
                  Create your account and start managing
                  projects with confidence.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">

                {/* Full name */}

                <div>
                  <label
                    htmlFor="name"
                    className="mb-2 block text-sm font-medium text-slate-700"
                  >
                    Full name
                  </label>

                  <input
                    id="name"
                    type="text"
                    autoComplete="name"
                    required
                    minLength={2}
                    maxLength={100}
                    placeholder="Enter your full name"
                    value={name}
                    onChange={(event) =>
                      setName(event.target.value)
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                  />
                </div>

                {/* Email */}

                <div>
                  <label
                    htmlFor="email"
                    className="mb-2 block text-sm font-medium text-slate-700"
                  >
                    Email address
                  </label>

                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    placeholder="you@example.com"
                    value={email}
                    onChange={(event) =>
                      setEmail(event.target.value)
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                  />
                </div>

                {/* Password */}

                <div>
                  <label
                    htmlFor="password"
                    className="mb-2 block text-sm font-medium text-slate-700"
                  >
                    Password
                  </label>

                  <div className="relative">
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      minLength={8}
                      maxLength={72}
                      placeholder="Create a strong password"
                      value={password}
                      onChange={(event) =>
                        setPassword(event.target.value)
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 pr-20 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                    />

                    <button
                      type="button"
                      onClick={() =>
                        setShowPassword(!showPassword)
                      }
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>

                  <p className="mt-2 text-xs text-slate-400">
                    Use at least 8 characters.
                  </p>
                </div>

                {/* Account type */}

                <div>
                  <label className="mb-3 block text-sm font-medium text-slate-700">
                    I want to join as
                  </label>

                  <div className="grid grid-cols-2 gap-3">

                    <button
                      type="button"
                      onClick={() => setRole("CLIENT")}
                      aria-pressed={role === "CLIENT"}
                      className={`rounded-xl border p-4 text-left transition ${
                        role === "CLIENT"
                          ? "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-500/10"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <span className="block text-sm font-semibold text-slate-900">
                        Client
                      </span>

                      <span className="mt-1 block text-xs leading-5 text-slate-500">
                        Manage projects and milestones
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setRole("FREELANCER")}
                      aria-pressed={role === "FREELANCER"}
                      className={`rounded-xl border p-4 text-left transition ${
                        role === "FREELANCER"
                          ? "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-500/10"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <span className="block text-sm font-semibold text-slate-900">
                        Freelancer
                      </span>

                      <span className="mt-1 block text-xs leading-5 text-slate-500">
                        Work on projects and submit deliverables
                      </span>
                    </button>

                  </div>
                </div>

                {/* Error message */}

                {error && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                  >
                    {error}
                  </div>
                )}

                {/* Submit button */}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl bg-[#102a43] px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-[#102a43]/10 transition hover:bg-[#173d5d] focus:outline-none focus:ring-4 focus:ring-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading
                    ? "Creating your account..."
                    : "Create account"}
                </button>

              </form>

              <p className="mt-7 text-center text-sm text-slate-500">
                Already have an account?{" "}
                <a
                  href="/login"
                  className="font-semibold text-emerald-700 hover:text-emerald-800"
                >
                  Sign in
                </a>
              </p>

              <p className="mt-8 text-center text-xs leading-5 text-slate-400">
                TrustLedger uses a simulated payment gateway for demonstration
                only. No real money is processed, held, or transferred.
                TrustLedger is not a regulated escrow service.
              </p>

            </div>
          </section>

        </div>
      </div>
    </main>
  );
}