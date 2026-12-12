
"use client";

import Brand from "@/components/brand";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type PendingOrder = {
  order_id: string;
  order_number: number;
  tracking_token?: string;
  total_amount: number;
  razorpay_order_id: string;
  razorpay_key_id: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
};

type RazorpaySuccessResponse = {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
};

type RazorpayOptions = {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill: {
    name: string;
    email: string;
    contact: string;
  };
  theme: {
    color: string;
  };
  handler: (response: RazorpaySuccessResponse) => void;
  modal: {
    ondismiss: () => void;
  };
};

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => {
      open: () => void;
    };
  }
}

export default function PaymentPage() {
  const router = useRouter();

  const [order, setOrder] = useState<PendingOrder | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [scriptReady, setScriptReady] = useState(false);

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
        parsed.total_amount === undefined ||
        !parsed.razorpay_order_id ||
        !parsed.razorpay_key_id
      ) {
        router.replace("/stalls");
        return;
      }

      setOrder(parsed as PendingOrder);
    } catch {
      router.replace("/stalls");
    }
  }, [router]);

  useEffect(() => {
    const existingScript = document.querySelector(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );

    if (existingScript) {
      setScriptReady(true);
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;

    script.onload = () => setScriptReady(true);
    script.onerror = () => {
      setError("Unable to load the payment gateway. Please refresh and try again.");
    };

    document.body.appendChild(script);
  }, []);

  async function handlePayment() {
    if (!order || loading) return;

    setError("");

    if (!scriptReady || !window.Razorpay) {
      setError("Payment gateway is still loading. Please try again in a moment.");
      return;
    }

    setLoading(true);

    const options: RazorpayOptions = {
      key: order.razorpay_key_id,
      amount: Math.round(Number(order.total_amount) * 100),
      currency: "INR",
      name: "CampusKart2026",
      description: `Order #${order.order_number}`,
      order_id: order.razorpay_order_id,
      prefill: {
        name: order.customer_name,
        email: order.customer_email,
        contact: order.customer_phone,
      },
      theme: {
        color: "#1d4ed8",
      },
      handler: async (response) => {
        try {
          console.info("Razorpay Checkout returned a payment response.");

          const verifyResponse = await fetch("/api/payment/verify", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              order_id: order.order_id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            }),
          });

          const result = await verifyResponse.json();

          if (!verifyResponse.ok || !result.success) {
            throw new Error(
              result.error ||
                "Payment verification is still pending. Please contact the event team if money was deducted."
            );
          }

          sessionStorage.setItem(
            "campuskart-paid-coupon",
            JSON.stringify({
              order_number: result.order_number,
              coupon_code: result.coupon_code,
              total_amount: order.total_amount,
            })
          );

          sessionStorage.removeItem("campuskart-pending-order");

          console.info("Payment verified successfully. Opening coupon page.");

          router.push("/coupon");
        } catch (err) {
          setError(
            err instanceof Error
              ? err.message
              : "Payment verification failed. Please contact the event team if money was deducted."
          );
          setLoading(false);
        }
      },
      modal: {
        ondismiss: () => {
          setLoading(false);
          console.info("Customer closed Razorpay Checkout.");
        },
      },
    };

    try {
      const checkout = new window.Razorpay(options);
      checkout.open();
    } catch (err) {
      console.error("Unable to open Razorpay Checkout:", err);
      setError("Unable to open the payment window. Please try again.");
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
    <main className="min-h-screen bg-[#F4F7FC] px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-xl">
        <div className="mb-6"><Brand /></div>
        <button
          type="button"
          onClick={() => router.push("/stalls")}
          className="mb-6 text-sm font-bold text-blue-800"
        >
          ← Back to marketplace
        </button>

        <section className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm">
          <div className="bg-gradient-to-br from-blue-900 to-blue-600 px-6 py-8 text-center text-white">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-white/15 text-3xl">
              ₹
            </div>

            <h1 className="mt-4 text-2xl font-extrabold">
              Complete Your Payment
            </h1>

            <p className="mt-2 text-sm leading-6 text-blue-100">
              Secure payment powered by Razorpay
            </p>
          </div>

          <div className="space-y-6 p-5 sm:p-7">
            <div className="rounded-2xl bg-blue-50 p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-blue-900">
                Your order number
              </p>

              <p className="mt-2 text-3xl font-black text-blue-950">
                #{order.order_number}
              </p>

              <div className="mt-5 flex items-center justify-between border-t border-blue-200 pt-4">
                <span className="font-semibold text-gray-800">
                  Total payable
                </span>

                <span className="text-2xl font-extrabold text-gray-950">
                  ₹{Number(order.total_amount).toFixed(2)}
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-gray-200 p-4">
              <h2 className="font-bold text-gray-950">
                Payment methods
              </h2>

              <p className="mt-2 text-sm leading-6 text-gray-600">
                Choose an available payment method in the secure Razorpay
                window. Options may include UPI, cards, net banking and
                wallets, depending on your account settings.
              </p>
            </div>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-800">
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handlePayment}
              disabled={loading || !scriptReady}
              className="w-full rounded-xl bg-blue-700 px-4 py-4 text-base font-extrabold text-white shadow-md shadow-blue-100 transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading
                ? "Please wait..."
                : !scriptReady
                  ? "Loading secure payment..."
                  : `Pay ₹${Number(order.total_amount).toFixed(2)}`}
            </button>

            <p className="text-center text-xs leading-5 text-gray-500">
              Your coupon will be generated only after the payment is
              successfully verified and captured.
            </p>
          </div>
        </section>

        <footer className="pt-7 text-center">
          <p className="text-sm font-bold text-gray-700">
            CampusKart2026
          </p>
        </footer>
      </div>
    </main>
  );
}
