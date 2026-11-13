"use client";

import { FormEvent, useEffect, useState } from "react";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Display a message after successful registration.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);

    if (params.get("registered") === "true") {
      const timeoutId = window.setTimeout(() => {
        setSuccessMessage(
          "Account created successfully. You can now sign in."
        );
      }, 0);

      return () => window.clearTimeout(timeoutId);
    }
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setSuccessMessage("");

    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail || !password) {
      setError("Please enter your email and password.");
      return;
    }

    setLoading(true);

    try {
      const result = await signIn("credentials", {
        email: normalizedEmail,
        password,
        redirect: false,
      });

      if (!result || result.error) {
        setError("Invalid email or password.");
        return;
      }

      const sessionResponse = await fetch("/api/auth/session", {
        method: "GET",
        cache: "no-store",
      });

      if (!sessionResponse.ok) {
        setError("Unable to retrieve your session. Please try again.");
        return;
      }

      const session = await sessionResponse.json();
      const role = session?.user?.role;

      if (role === "CLIENT") {
        router.replace("/client/dashboard");
      } else if (role === "FREELANCER") {
        router.replace("/freelancer/dashboard");
      } else {
        setError("Your account role could not be verified.");
      }
    } catch (err) {
      console.error("Login error:", err);
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-6xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl lg:grid-cols-2">

        {/* Left branding section */}
        <section className="relative flex flex-col justify-between overflow-hidden bg-[#102B43] p-8 text-white md:p-12">

          <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-emerald-400/10 blur-3xl" />

          <Link href="/" className="relative flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-400 text-xl font-bold text-[#102B43]">
              T
            </div>

            <span className="text-2xl font-bold tracking-tight">
              TrustLedger
            </span>
          </Link>

          <div className="relative my-16 max-w-md">
            <p className="mb-6 text-sm font-bold uppercase tracking-[0.25em] text-emerald-300">
              Welcome back
            </p>

            <h1 className="text-4xl font-bold leading-tight md:text-5xl">
              Your projects.
              <br />
              Your milestones.
              <br />
              Your progress.
            </h1>

            <p className="mt-7 text-base leading-8 text-slate-300">
              Continue managing your freelance projects,
              tracking milestones and maintaining transparent
              payment records in one organized workspace.
            </p>
          </div>

          <div className="relative border-t border-white/15 pt-6">
            <p className="text-sm text-slate-400">
              A smarter way to manage freelance collaboration.
            </p>
          </div>
        </section>

        {/* Right login form */}
        <section className="flex items-center justify-center p-6 md:p-12">

          <div className="w-full max-w-md">

            <div className="mb-9">
              <p className="mb-3 text-sm font-bold uppercase tracking-wider text-emerald-600">
                Welcome back
              </p>

              <h2 className="text-3xl font-bold tracking-tight text-slate-900">
                Sign in to TrustLedger
              </h2>

              <p className="mt-3 text-sm leading-6 text-slate-500">
                Enter your account details to continue.
              </p>
            </div>

            {/* Registration success message */}
            {successMessage && (
              <div
                role="status"
                className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
              >
                {successMessage}
              </div>
            )}

            {/* Error message */}
            {error && (
              <div
                role="alert"
                className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">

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
                  placeholder="you@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  disabled={loading}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 disabled:opacity-60"
                />
              </div>

              {/* Password */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label
                    htmlFor="password"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Password
                  </label>
                </div>

                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    disabled={loading}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 pr-16 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 disabled:opacity-60"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-emerald-700 hover:text-emerald-900"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-[#102B43] px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-slate-900/10 transition hover:bg-[#193D5B] focus:outline-none focus:ring-4 focus:ring-slate-400/30 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? "Signing in..." : "Sign in"}
              </button>

            </form>

            {/* Registration link */}
            <p className="mt-8 text-center text-sm text-slate-500">
              Don&apos;t have an account?{" "}
              <Link
                href="/register"
                className="font-semibold text-emerald-700 hover:text-emerald-900"
              >
                Create account
              </Link>
            </p>

            {/* Disclaimer */}
            <p className="mt-10 text-center text-xs leading-6 text-slate-400">
              TrustLedger uses a simulated payment gateway for demonstration
              only. No real money is processed, held, or transferred.
              TrustLedger is not a regulated escrow service.
            </p>

          </div>
        </section>

      </div>
    </main>
  );
}