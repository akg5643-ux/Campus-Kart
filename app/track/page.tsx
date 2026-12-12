
"use client";

import Brand from "@/components/brand";

import { useEffect, useState } from "react";

type StallOrder = {
  stall_order_number: number;
  stall_name: string;
  subtotal: number;
  order_status: string;
};

type TrackedOrder = {
  order_number: number;
  customer_name: string;
  total_amount: number;
  payment_status: string;
  order_status: string;
  created_at: string;
  stalls: StallOrder[];
};

const statusLabels: Record<string, string> = {
  payment_pending: "Payment Pending",
  pending: "Pending",
  verification_pending: "Payment Verification Pending",
  verified: "Payment Verified",
  rejected: "Payment Rejected",
  confirmed: "Confirmed",
  preparing: "Preparing",
  ready_for_pickup: "Ready for Pickup",
  collected: "Collected",
  cancelled: "Cancelled",
};

function formatStatus(status: string) {
  return (
    statusLabels[status] ||
    status.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase())
  );
}

function formatMoney(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));
}

export default function TrackOrderPage() {
  const [orderNumber, setOrderNumber] = useState("");
  const [trackingToken, setTrackingToken] = useState("");
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("campuskart-pending-order");

      if (saved) {
        const pendingOrder = JSON.parse(saved);

        if (pendingOrder.order_number) {
          setOrderNumber(String(pendingOrder.order_number));
        }

        if (pendingOrder.tracking_token) {
          setTrackingToken(String(pendingOrder.tracking_token));
        }
      }
    } catch {
      console.error("Could not read saved order details.");
    }
  }, []);

  async function handleTrackOrder(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setError("");
    setOrder(null);

    if (!orderNumber.trim() || !trackingToken.trim()) {
      setError("Please enter both your order number and tracking token.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/track", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          order_number: orderNumber.trim(),
          tracking_token: trackingToken.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to track your order.");
      }

      setOrder(result.order);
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

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-10">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6"><Brand /></div>
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-gray-900">
            Track Your Order
          </h1>
          <p className="mt-2 text-gray-600">
            Check your payment and stall-wise order progress.
          </p>
        </div>

        <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <form onSubmit={handleTrackOrder} className="space-y-4">
            <div>
              <label className="mb-2 block text-sm font-semibold text-gray-700">
                Order Number
              </label>
              <input
                type="number"
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="Enter your order number"
                className="w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-900 outline-none focus:border-blue-600"
                required
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-gray-700">
                Tracking Token
              </label>
              <input
                type="password"
                value={trackingToken}
                onChange={(e) => setTrackingToken(e.target.value)}
                placeholder="Enter your tracking token"
                className="w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-900 outline-none focus:border-blue-600"
                required
                autoComplete="off"
              />
              <p className="mt-1 text-xs text-gray-500">
                Your tracking token is private. Do not share it with anyone.
              </p>
            </div>

            {error && (
              <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Checking Order..." : "Track Order"}
            </button>
          </form>
        </section>

        {order && (
          <section className="mt-6 space-y-5 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm text-gray-500">Order Number</p>
                <h2 className="text-2xl font-bold text-gray-900">
                  #{order.order_number}
                </h2>
              </div>

              <span className="rounded-full bg-blue-50 px-3 py-1 text-sm font-semibold text-blue-700">
                {formatStatus(order.order_status)}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 rounded-xl bg-gray-50 p-4 sm:grid-cols-2">
              <div>
                <p className="text-sm text-gray-500">Customer</p>
                <p className="font-semibold text-gray-900">
                  {order.customer_name}
                </p>
              </div>

              <div>
                <p className="text-sm text-gray-500">Total Amount</p>
                <p className="font-semibold text-gray-900">
                  {formatMoney(order.total_amount)}
                </p>
              </div>

              <div>
                <p className="text-sm text-gray-500">Payment Status</p>
                <p className="font-semibold text-gray-900">
                  {formatStatus(order.payment_status)}
                </p>
              </div>

              <div>
                <p className="text-sm text-gray-500">Order Date</p>
                <p className="font-semibold text-gray-900">
                  {new Date(order.created_at).toLocaleString("en-IN")}
                </p>
              </div>
            </div>

            <div>
              <h3 className="mb-3 text-lg font-bold text-gray-900">
                Stall-wise Order Status
              </h3>

              <div className="space-y-3">
                {order.stalls.map((stall) => (
                  <div
                    key={stall.stall_order_number}
                    className="rounded-xl border border-gray-200 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h4 className="font-bold text-gray-900">
                          {stall.stall_name}
                        </h4>
                        <p className="text-sm text-gray-500">
                          Stall Order #{stall.stall_order_number}
                        </p>
                      </div>

                      <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
                        {formatStatus(stall.order_status)}
                      </span>
                    </div>

                    <p className="mt-3 text-sm text-gray-600">
                      Stall Subtotal:{" "}
                      <span className="font-semibold text-gray-900">
                        {formatMoney(stall.subtotal)}
                      </span>
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleTrackOrder.bind(null, {
                preventDefault: () => {},
              } as React.FormEvent<HTMLFormElement>)}
              disabled={loading}
              className="w-full rounded-lg border border-blue-600 px-4 py-3 font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-60"
            >
              Refresh Order Status
            </button>
          </section>
        )}

        <p className="mt-6 text-center text-sm text-gray-500">
          CampusKart2026
        </p>
      </div>
    </main>
  );
}
