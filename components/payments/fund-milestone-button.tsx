"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Props = {
  milestoneId: string;
  paymentStatus: string;
  workStatus: string;
  amountPaise: string;
};

export default function FundMilestoneButton({
  milestoneId,
  paymentStatus,
  workStatus,
  amountPaise,
}: Props) {
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const amount = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(Number(amountPaise) / 100);

  const canFund =
    workStatus === "APPROVED" &&
    (paymentStatus === "UNFUNDED" || paymentStatus === "FAILED");

  async function createPaymentOrder() {
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/milestones/${milestoneId}/payments`,
        {
          method: "POST",
        }
      );

      const result = await response.json();

      if (!response.ok) {
        setError(result.message || "Unable to create payment order.");
        return;
      }

      const params = new URLSearchParams({
        paymentId: result.payment.id,
      });

      router.push(`/checkout?${params.toString()}`);
    } catch {
      setError("Unable to connect to the payment service.");
    } finally {
      setLoading(false);
    }
  }

  if (!canFund) {
    return (
      <div className="mt-4 rounded-lg bg-slate-50 p-3">
        <p className="text-sm font-medium text-slate-600">
          {paymentStatus === "CAPTURED"
            ? "Payment completed."
            : workStatus !== "APPROVED"
              ? "Client approval is required before funding this milestone."
              : `Payment status: ${paymentStatus}`}
        </p>
      </div>
    );
  }

  return (
    <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">
            Ready for Funding
          </p>

          <p className="mt-1 text-lg font-bold text-emerald-950">
            {amount}
          </p>
        </div>

        <button
          type="button"
          onClick={createPaymentOrder}
          disabled={loading}
          className="rounded-xl bg-[#102B43] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#183D5B] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? "Creating Order..." : "Fund Milestone"}
        </button>
      </div>

      {error && (
        <p className="mt-3 rounded-lg bg-red-100 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {success && (
        <p className="mt-3 rounded-lg bg-emerald-100 p-3 text-sm text-emerald-800">
          {success}
        </p>
      )}

      <p className="mt-3 text-xs leading-5 text-emerald-800">
        Demonstration only. This uses a simulated payment gateway and does
        not process real money.
      </p>
    </div>
  );
}