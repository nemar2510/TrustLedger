"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Props = {
  paymentId: string;
};

type CheckoutData = {
  payment: {
    id: string;
    orderId: string;
    amountPaise: string;
    currency: string;
    status: string;
  };
  milestone: {
    id: string;
    title: string;
    workStatus: string;
    paymentStatus: string;
    project: {
      title: string;
      status: string;
    };
  };
};

export default function MockCheckout({ paymentId }: Props) {
  const router = useRouter();

  const [data, setData] = useState<CheckoutData | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadCheckout() {
      try {
        const response = await fetch(`/api/payments/${paymentId}`);
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.message || "Unable to load checkout.");
        }

        if (!cancelled) {
          setData(result);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to connect to the server."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadCheckout();

    return () => {
      cancelled = true;
    };
  }, [paymentId]);

  async function simulatePayment(outcome: "SUCCESS" | "FAILURE") {
    setProcessing(true);
    setError("");

    try {
      const response = await fetch(
        `/api/payments/${paymentId}/simulate`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ outcome }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Payment simulation failed.");
      }

      router.push(
        `/payment-result?paymentId=${encodeURIComponent(paymentId)}`
      );
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to connect to the payment service."
      );
    } finally {
      setProcessing(false);
    }
  }

  const amount = data
    ? new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: data.payment.currency,
      }).format(Number(data.payment.amountPaise) / 100)
    : "";

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-slate-600">Loading checkout...</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6">
        <p className="font-semibold text-red-700">
          {error || "Unable to load checkout."}
        </p>
        <button
          onClick={() => router.push("/client/dashboard")}
          className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  const alreadyProcessed =
    data.payment.status === "CAPTURED" ||
    data.payment.status === "FAILED";

  return (
    <div className="mx-auto max-w-xl">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="bg-[#102B43] px-7 py-6 text-white">
          <p className="text-sm font-medium text-slate-300">
            TRUSTLEDGER · DEMO CHECKOUT
          </p>
          <h1 className="mt-2 text-2xl font-bold">
            Complete your payment
          </h1>
          <p className="mt-2 text-sm text-slate-300">
            Simulated payment gateway for demonstration.
          </p>
        </div>

        <div className="space-y-5 p-7">
          <div>
            <p className="text-sm text-slate-500">Project</p>
            <p className="mt-1 font-semibold text-slate-900">
              {data.milestone.project.title}
            </p>
          </div>

          <div>
            <p className="text-sm text-slate-500">Milestone</p>
            <p className="mt-1 font-semibold text-slate-900">
              {data.milestone.title}
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 p-5">
            <p className="text-sm text-slate-500">Payment amount</p>
            <p className="mt-2 text-3xl font-bold text-slate-950">
              {amount}
            </p>
            <p className="mt-2 break-all text-xs text-slate-500">
              Order ID: {data.payment.orderId}
            </p>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
            <p className="text-sm font-semibold text-amber-900">
              Demonstration only
            </p>
            <p className="mt-1 text-sm leading-6 text-amber-800">
              No real money will be charged or transferred. Selecting an
              outcome simulates a gateway response on the server.
              TrustLedger is not a regulated escrow service.
            </p>
          </div>

          {alreadyProcessed ? (
            <div className="rounded-xl bg-slate-100 p-4">
              <p className="font-semibold text-slate-800">
                This payment has already been processed.
              </p>
              <p className="mt-1 text-sm text-slate-600">
                Current status: {data.payment.status}
              </p>
              <button
                onClick={() => router.push("/client/dashboard")}
                className="mt-4 rounded-lg bg-[#102B43] px-5 py-3 text-sm font-semibold text-white"
              >
                Return to Dashboard
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <button
                type="button"
                disabled={processing}
                onClick={() => simulatePayment("SUCCESS")}
                className="w-full rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {processing
                  ? "Processing..."
                  : "Simulate Successful Payment"}
              </button>

              <button
                type="button"
                disabled={processing}
                onClick={() => simulatePayment("FAILURE")}
                className="w-full rounded-xl border border-red-200 bg-white px-5 py-3 font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
              >
                Simulate Failed Payment
              </button>
            </div>
          )}

          {error && (
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}