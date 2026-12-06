
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type PendingOrder = {
  order_id: string;
  order_number: number;
  tracking_token: string;
  total_amount: number;
};

export default function PaymentPage() {
  const router = useRouter();

  const [order, setOrder] = useState<PendingOrder | null>(null);
  const [reference, setReference] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      const savedOrder = sessionStorage.getItem(
        "campuskart-pending-order"
      );

      if (!savedOrder) {
        router.replace("/stalls");
        return;
      }

      const parsed = JSON.parse(savedOrder);

      if (
        !parsed.order_id ||
        !parsed.order_number ||
        !parsed.tracking_token ||
        parsed.total_amount === undefined
      ) {
        router.replace("/stalls");
        return;
      }

      setOrder(parsed);
    } catch {
      router.replace("/stalls");
    }
  }, [router]);

  async function copyToken() {
    if (!order) return;

    try {
      await navigator.clipboard.writeText(order.tracking_token);
      setCopied(true);
    } catch {
      setError("Unable to copy automatically. Please select and copy your token.");
    }
  }

  async function handlePaymentSubmission(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();
    setError("");

    if (!order) return;

    if (reference.trim().length < 6) {
      setError("Please enter a valid UPI transaction reference.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/payment/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          order_id: order.order_id,
          tracking_token: order.tracking_token,
          payment_reference: reference.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.error || "Unable to submit payment details."
        );
      }

      // Keep sessionStorage so the tracking page can prefill credentials.
      setSubmitted(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  if (!order) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
        <p className="font-medium text-gray-700">
          Loading payment details...
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F4F7FC] px-4 py-7 sm:py-12">
      <div className="mx-auto max-w-xl">

        <button
          onClick={() => router.push("/stalls")}
          className="mb-6 text-sm font-bold text-blue-800"
        >
          ← Back to marketplace
        </button>

        {submitted ? (
          <section className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm">

            <div className="bg-gradient-to-br from-blue-800 to-blue-600 px-6 py-8 text-center text-white">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-white/20 text-4xl">
                ✓
              </div>

              <h1 className="mt-4 text-2xl font-extrabold">
                Payment Submitted!
              </h1>

              <p className="mt-2 text-sm leading-6 text-blue-100">
                Your payment details have been received and are waiting for verification.
              </p>
            </div>

            <div className="space-y-5 p-5 sm:p-7">

              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-amber-900">
                  Payment Status
                </p>

                <p className="mt-1 text-lg font-extrabold text-amber-950">
                  Verification Pending
                </p>

                <p className="mt-2 text-sm leading-5 text-amber-950">
                  Your order will be confirmed only after the admin verifies the actual transaction.
                </p>
              </div>

              <div className="rounded-2xl bg-gray-50 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-gray-600">
                  YOUR ORDER NUMBER
                </p>

                <p className="mt-2 text-4xl font-black text-gray-950">
                  #{order.order_number}
                </p>

                <div className="mt-4 flex items-center justify-between border-t border-gray-200 pt-4">
                  <span className="text-sm font-semibold text-gray-700">
                    Total Amount
                  </span>

                  <span className="text-xl font-extrabold text-gray-950">
                    ₹{Number(order.total_amount).toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-blue-950">
                  YOUR PRIVATE TRACKING TOKEN
                </p>

                <p className="mt-3 break-all rounded-xl border border-blue-200 bg-white p-3 font-mono text-sm leading-6 text-gray-950 select-all">
                  {order.tracking_token}
                </p>

                <button
                  type="button"
                  onClick={copyToken}
                  className="mt-3 w-full rounded-xl border border-blue-700 bg-white px-4 py-3 font-bold text-blue-800 hover:bg-blue-100"
                >
                  {copied ? "✓ Token Copied" : "Copy Tracking Token"}
                </button>

                <p className="mt-3 text-xs leading-5 text-blue-950">
                  Keep this token safe. You need it together with your order number to access your tracking page. Never share it with vendors.
                </p>
              </div>

              <button
                type="button"
                onClick={() => router.push("/track")}
                className="w-full rounded-xl bg-blue-700 px-4 py-4 text-base font-extrabold text-white shadow-md shadow-blue-100 hover:bg-blue-800"
              >
                Track My Order →
              </button>

              <button
                type="button"
                onClick={() => router.push("/stalls")}
                className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 font-bold text-gray-800 hover:bg-gray-50"
              >
                Back to Marketplace
              </button>

            </div>
          </section>
        ) : (
          <section className="rounded-3xl border border-gray-200 bg-white p-5 shadow-sm sm:p-7">

            <h1 className="text-2xl font-extrabold text-gray-950">
              Complete Your Payment
            </h1>

            <p className="mt-2 text-sm leading-6 text-gray-700">
              Scan the official college QR code and pay the exact amount.
            </p>

            <div className="mt-6 rounded-2xl bg-blue-50 p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-blue-900">
                YOUR ORDER NUMBER
              </p>

              <p className="mt-2 text-3xl font-black text-blue-950">
                #{order.order_number}
              </p>

              <p className="mt-5 text-xs font-bold uppercase tracking-wider text-blue-900">
                TOTAL AMOUNT PAYABLE
              </p>

              <p className="mt-2 text-3xl font-black text-blue-950">
                ₹{Number(order.total_amount).toFixed(2)}
              </p>
            </div>

            <div className="mt-7 text-center">
              <h2 className="text-lg font-extrabold text-gray-950">
                Official College UPI QR
              </h2>

              <div className="mt-4 rounded-2xl border-2 border-dashed border-gray-300 p-8">
                <div className="text-6xl">▦</div>

                <p className="mt-3 font-bold text-gray-800">
                  College QR code will appear here
                </p>

                <p className="mt-2 text-sm text-gray-700">
                  The official college QR has not been added yet.
                </p>
              </div>

              <p className="mt-4 text-sm font-bold text-red-700">
                Do not pay until the official college QR code is added.
              </p>
            </div>

            <form
              onSubmit={handlePaymentSubmission}
              className="mt-8 space-y-5"
            >
              <div>
                <h2 className="text-lg font-extrabold text-gray-950">
                  Submit Your Payment Reference
                </h2>

                <p className="mt-2 text-sm leading-6 text-gray-700">
                  After paying, enter the transaction reference shown in your UPI app.
                </p>
              </div>

              <div>
                <label className="mb-2 block text-sm font-bold text-gray-900">
                  UPI Transaction Reference *
                </label>

                <input
                  required
                  minLength={6}
                  maxLength={100}
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="Enter your UPI transaction reference"
                  className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3.5 text-gray-950 placeholder:text-gray-500 outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              {error && (
                <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-blue-700 px-4 py-4 font-extrabold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading
                  ? "Submitting..."
                  : "I Have Paid – Submit for Verification"}
              </button>

              <p className="text-center text-xs leading-5 text-gray-700">
                Submitting payment details does not confirm your order. Confirmation happens only after admin verification.
              </p>
            </form>
          </section>
        )}

        <footer className="pb-5 pt-7 text-center">
          <p className="text-sm font-bold text-gray-700">
            CampusKart2026
          </p>
        </footer>
      </div>
    </main>
  );
}
