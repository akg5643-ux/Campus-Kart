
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
        !parsed.total_amount
      ) {
        router.replace("/stalls");
        return;
      }

      setOrder(parsed);
    } catch {
      router.replace("/stalls");
    }
  }, [router]);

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

      setSubmitted(true);

      sessionStorage.removeItem("campuskart-pending-order");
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
      <main className="min-h-screen flex items-center justify-center">
        <p className="text-gray-600">Loading payment details...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-10">
      <div className="max-w-xl mx-auto">
        <button
          onClick={() => router.push("/stalls")}
          className="text-blue-600 text-sm mb-6"
        >
          ← Back to marketplace
        </button>

        {submitted ? (
          <div className="bg-white rounded-2xl shadow-sm p-8 text-center">
            <div className="text-5xl mb-4">⏳</div>

            <h1 className="text-2xl font-bold text-gray-900">
              Payment verification pending
            </h1>

            <p className="text-gray-600 mt-3">
              Your payment details have been submitted successfully.
              Our team will verify the transaction before confirming
              your order.
            </p>

            <div className="bg-yellow-50 rounded-xl p-5 mt-6 text-left">
              <p className="text-sm text-yellow-800">
                Payment status
              </p>
              <p className="font-bold text-yellow-900 mt-1">
                Verification Pending
              </p>
            </div>

            <div className="border rounded-xl p-5 mt-5 text-left space-y-3">
              <div className="flex justify-between">
                <span className="text-gray-500">Order number</span>
                <strong>#{order.order_number}</strong>
              </div>

              <div className="flex justify-between">
                <span className="text-gray-500">Amount</span>
                <strong>₹{Number(order.total_amount).toFixed(2)}</strong>
              </div>
            </div>

            <p className="text-sm text-gray-500 mt-5">
              Please keep your order number for future reference.
            </p>

            <button
              onClick={() => router.push("/stalls")}
              className="mt-6 w-full bg-blue-600 text-white py-3 rounded-lg font-semibold"
            >
              Back to marketplace
            </button>
          </div>
        ) : (
          <div className="bg-white rounded-2xl shadow-sm p-6 md:p-8">
            <h1 className="text-3xl font-bold text-gray-900">
              Complete your payment
            </h1>

            <p className="text-gray-600 mt-2">
              Scan the official college QR code and pay the exact amount.
            </p>

            <div className="bg-blue-50 rounded-xl p-5 mt-6">
              <p className="text-sm text-blue-700">
                Your order number
              </p>
              <p className="text-2xl font-bold text-blue-900 mt-1">
                #{order.order_number}
              </p>

              <p className="text-sm text-blue-700 mt-4">
                Total amount payable
              </p>
              <p className="text-3xl font-bold text-blue-900 mt-1">
                ₹{Number(order.total_amount).toFixed(2)}
              </p>
            </div>

            <div className="mt-7 text-center">
              <h2 className="font-semibold text-gray-900 text-lg">
                Official College UPI QR
              </h2>

              <div className="mt-4 border-2 border-dashed border-gray-300 rounded-xl p-8">
                <div className="text-6xl">▦</div>
                <p className="font-medium text-gray-700 mt-3">
                  College QR code will appear here
                </p>
                <p className="text-sm text-gray-500 mt-2">
                  The official college QR has not been added yet.
                </p>
              </div>

              <p className="text-sm text-red-600 font-medium mt-4">
                Do not pay until the official college QR code is added.
              </p>
            </div>

            <form
              onSubmit={handlePaymentSubmission}
              className="mt-8 space-y-4"
            >
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  After completing your UPI payment
                </h2>

                <p className="text-sm text-gray-500 mt-1">
                  Enter the transaction reference shown in your UPI app.
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  UPI transaction reference *
                </label>

                <input
                  required
                  minLength={6}
                  maxLength={100}
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="Enter your UPI transaction reference"
                  className="w-full border border-gray-300 rounded-lg px-4 py-3 text-gray-900"
                />
              </div>

              {error && (
                <p className="bg-red-50 text-red-600 text-sm p-3 rounded-lg">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white font-semibold py-3 rounded-lg"
              >
                {loading
                  ? "Submitting..."
                  : "I have paid – Submit for verification"}
              </button>

              <p className="text-xs text-gray-500 text-center">
                Clicking this button does not confirm your order.
                Confirmation happens only after admin verification.
              </p>
            </form>
          </div>
        )}
      </div>
    </main>
  );
}
