type PaymentHistoryItem = {
  id: string;
  amountPaise: string;
  currency: string;
  status: string;
  orderId: string;
  paymentId: string | null;
  createdAt: string;
  capturedAt: string | null;
  milestone: {
    title: string;
    project: {
      title: string;
    };
  };
};

type PaymentHistoryProps = {
  payments: PaymentHistoryItem[];
};

function formatCurrency(amountInPaise: string, currency: string) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(Number(amountInPaise) / 100);
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}

function getStatusStyle(status: string) {
  switch (status) {
    case "CAPTURED":
      return "bg-emerald-50 text-emerald-700";

    case "FAILED":
      return "bg-red-50 text-red-700";

    case "PENDING":
    case "CREATED":
    case "AUTHORIZED":
      return "bg-amber-50 text-amber-700";

    default:
      return "bg-slate-100 text-slate-600";
  }
}

export default function PaymentHistory({
  payments,
}: PaymentHistoryProps) {
  return (
    <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Payment History
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            Review your simulated payment transactions.
          </p>
        </div>

        <span className="w-fit rounded-full bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700">
          {payments.length} {payments.length === 1 ? "Transaction" : "Transactions"}
        </span>
      </div>

      {payments.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center">
          <p className="font-semibold text-slate-800">
            No payment records yet
          </p>

          <p className="mt-2 text-sm text-slate-500">
            Your payment transactions will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {payments.map((payment) => (
            <article
              key={payment.id}
              className="rounded-xl border border-slate-200 p-5 transition hover:border-emerald-200"
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
                    {payment.milestone.project.title}
                  </p>

                  <h3 className="mt-1 font-bold text-slate-900">
                    {payment.milestone.title}
                  </h3>

                  <p className="mt-2 text-xs text-slate-500">
                    {formatDate(payment.capturedAt ?? payment.createdAt)}
                  </p>
                </div>

                <div className="sm:text-right">
                  <p className="text-lg font-bold text-slate-900">
                    {formatCurrency(payment.amountPaise, payment.currency)}
                  </p>

                  <span
                    className={`mt-2 inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getStatusStyle(payment.status)}`}
                  >
                    {payment.status}
                  </span>
                </div>
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3">
                <p className="text-xs text-slate-400">
                  {payment.paymentId
                    ? "Mock Payment Reference"
                    : "Mock Order Reference"}
                </p>

                <p className="mt-1 break-all font-mono text-xs text-slate-600">
                  {payment.paymentId ?? payment.orderId}
                </p>
              </div>
            </article>
          ))}
        </div>
      )}

      <p className="mt-5 text-xs leading-5 text-slate-400">
        These records represent simulated payment activity, not actual
        financial transactions or freelancer payouts.
      </p>
    </section>
  );
}