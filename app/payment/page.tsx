"use client";

import Brand from "@/components/brand";
import Script from "next/script";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type PendingOrder = {
  order_id: string;
  order_number: number;
  tracking_token: string;
  total_amount: number;
  cashfree_order_id: string;
  payment_session_id: string;
  cashfree_mode: "sandbox" | "production";
};

type CashfreeInstance = {
  checkout: (options: {
    paymentSessionId: string;
    redirectTarget: "_self" | "_modal";
  }) => Promise<{
    error?: {
      message?: string;
    };
  } | undefined>;
};

declare global {
  interface Window {
    Cashfree?: (options: {
      mode: "sandbox" | "production";
    }) => CashfreeInstance;
  }
}

export default function PaymentPage() {
  const router = useRouter();

  const [order, setOrder] =
    useState<PendingOrder | null>(null);

  const [initialising, setInitialising] = useState(true);
  const [scriptReady, setScriptReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function verifyPayment(
    pendingOrder: PendingOrder
  ) {
    setLoading(true);
    setError("");
    setMessage("Checking payment status...");

    try {
      const response = await fetch(
        "/api/payment/verify",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            order_id: pendingOrder.order_id,
            cashfree_order_id:
              pendingOrder.cashfree_order_id,
            tracking_token:
              pendingOrder.tracking_token,
          }),
        }
      );

      const result = await response.json();

      if (response.status === 202) {
        setMessage(
          "Payment is not confirmed yet. Check again if money has been deducted."
        );
        return;
      }

      if (!response.ok || !result.success) {
        throw new Error(
          result.error || "Payment verification failed."
        );
      }

      sessionStorage.setItem(
        "campuskart-paid-coupon",
        JSON.stringify({
          order_number: result.order_number,
          coupon_code: result.coupon_code,
          total_amount: result.total_amount,
        })
      );

      sessionStorage.removeItem(
        "campuskart-pending-order"
      );

      localStorage.removeItem("campuskart-cart");

      router.replace("/coupon");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to verify payment."
      );

      setMessage("");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    try {
      const savedOrder = sessionStorage.getItem(
        "campuskart-pending-order"
      );

      if (!savedOrder) {
        setError("No pending order found.");
        return;
      }

      const parsed: PendingOrder =
        JSON.parse(savedOrder);

      if (
        !parsed.order_id ||
        !parsed.tracking_token ||
        !parsed.cashfree_order_id ||
        !parsed.payment_session_id ||
        !["sandbox", "production"].includes(
          parsed.cashfree_mode
        )
      ) {
        setError(
          "Invalid payment session. Please return to checkout."
        );
        return;
      }

      setOrder(parsed);

      const params = new URLSearchParams(
        window.location.search
      );

      if (
        params.get("order_id") ===
        parsed.cashfree_order_id
      ) {
        void verifyPayment(parsed);
      }
    } catch {
      setError("Unable to load payment details.");
    } finally {
      setInitialising(false);
    }

    // Initialise once when the payment page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handlePayment() {
    if (!order || !window.Cashfree) {
      setError("Payment gateway is not ready.");
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const cashfree = window.Cashfree({
        mode: order.cashfree_mode,
      });

      const result = await cashfree.checkout({
        paymentSessionId: order.payment_session_id,
        redirectTarget: "_self",
      });

      if (result?.error) {
        setError(
          result.error.message ||
            "Unable to open payment checkout."
        );
      }
    } catch {
      setError("Unable to open Cashfree checkout.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#FFF5E8] px-4 py-8 text-[#191919]">

      <Script
        src="https://sdk.cashfree.com/js/v3/cashfree.js"
        strategy="afterInteractive"
        onReady={() => setScriptReady(true)}
        onError={() =>
          setError("Unable to load Cashfree SDK.")
        }
      />

      <div className="mx-auto max-w-lg">

        <div className="mb-6">
          <Brand />
        </div>

        {initialising ? (
          <p className="py-12 text-center">
            Loading payment details...
          </p>
        ) : !order ? (
          <section className="rounded-3xl bg-white p-6 shadow-sm">

            <h1 className="text-xl font-bold">
              Payment unavailable
            </h1>

            <p className="mt-3 text-sm text-red-600">
              {error}
            </p>

            <button
              onClick={() => router.push("/stalls")}
              className="mt-5 rounded-xl bg-[#FF5722] px-5 py-3 font-bold text-white"
            >
              Back to marketplace
            </button>

          </section>
        ) : (
          <section className="overflow-hidden rounded-3xl border border-orange-100 bg-white shadow-sm">

            <div className="bg-[#191919] p-7 text-center text-white">

              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#FF5722] text-3xl font-bold">
                ₹
              </div>

              <h1 className="mt-4 text-2xl font-extrabold">
                Complete Your Payment
              </h1>

              <p className="mt-2 text-sm text-gray-300">
                Secure checkout powered by Cashfree
              </p>

              {order.cashfree_mode === "sandbox" && (
                <p className="mt-3 rounded-lg bg-yellow-100 p-2 text-sm font-bold text-yellow-900">
                  TEST MODE — No real money
                </p>
              )}

            </div>

            <div className="space-y-5 p-6">

              <div className="rounded-2xl bg-[#FFF5E8] p-5">

                <p className="text-sm text-gray-600">
                  Order number
                </p>

                <p className="mt-1 text-2xl font-black">
                  #{order.order_number}
                </p>

                <div className="mt-5 flex items-center justify-between border-t border-orange-200 pt-4">

                  <span className="font-semibold">
                    Total payable
                  </span>

                  <span className="text-2xl font-black">
                    ₹{Number(order.total_amount).toFixed(2)}
                  </span>

                </div>
              </div>

              <p className="text-sm leading-6 text-gray-600">
                Pay securely using the available UPI,
                card or other payment options.
                Your order will be confirmed after
                successful payment verification.
              </p>

              {error && (
                <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </div>
              )}

              {message && (
                <div className="rounded-xl bg-orange-50 p-3 text-sm text-orange-900">
                  {message}
                </div>
              )}

              <button
                type="button"
                onClick={handlePayment}
                disabled={loading || !scriptReady}
                className="w-full rounded-xl bg-[#FF5722] px-4 py-4 font-extrabold text-white transition hover:bg-orange-700 disabled:opacity-50"
              >
                {loading
                  ? "Please wait..."
                  : !scriptReady
                    ? "Loading secure checkout..."
                    : `Pay ₹${Number(
                        order.total_amount
                      ).toFixed(2)}`}
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => verifyPayment(order)}
                className="w-full rounded-xl border border-gray-300 px-4 py-3 text-sm font-bold disabled:opacity-50"
              >
                Already paid? Check payment status
              </button>

              <p className="text-center text-xs leading-5 text-gray-500">
                Do not pay again if money has already
                been deducted. Check your payment
                status first.
              </p>

            </div>
          </section>
        )}

        <footer className="mt-8 text-center text-sm text-gray-500">
          CampusKart 2026
        </footer>

      </div>
    </main>
  );
}