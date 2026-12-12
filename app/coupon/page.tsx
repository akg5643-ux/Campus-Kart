
"use client";

import Brand from "@/components/brand";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type CouponDetails = {
  order_number: number;
  coupon_code: string;
  total_amount: number;
};

export default function CouponPage() {
  const router = useRouter();
  const [coupon, setCoupon] = useState<CouponDetails | null>(null);

  useEffect(() => {
    try {
      const savedCoupon = sessionStorage.getItem(
        "campuskart-paid-coupon"
      );

      if (!savedCoupon) {
        router.replace("/stalls");
        return;
      }

      const parsed = JSON.parse(savedCoupon);

      if (!parsed.order_number || !parsed.coupon_code) {
        router.replace("/stalls");
        return;
      }

      setCoupon(parsed);
    } catch {
      router.replace("/stalls");
    }
  }, [router]);

  if (!coupon) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
        <p className="font-medium text-gray-700">
          Preparing your coupon...
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F4F7FC] px-4 py-10 sm:py-14">
      <div className="mx-auto max-w-xl">
        <div className="mb-6"><Brand /></div>
        <div className="mb-7 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-3xl text-green-700">
            ✓
          </div>

          <h1 className="mt-4 text-3xl font-black text-gray-950">
            Payment Successful!
          </h1>

          <p className="mt-2 text-gray-600">
            Your CampusKart coupon is ready.
          </p>
        </div>

        <section className="overflow-hidden rounded-3xl border border-blue-200 bg-white shadow-xl">
          <div className="relative overflow-hidden bg-gradient-to-br from-blue-950 via-blue-800 to-indigo-700 px-6 py-8 text-center text-white">
            <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full border-[18px] border-white/10" />
            <div className="absolute -bottom-14 -left-8 h-36 w-36 rounded-full border-[18px] border-white/10" />

            <p className="relative text-xs font-bold uppercase tracking-[0.3em] text-blue-200">
              CampusKart2026 Presents
            </p>

            <h2 className="relative mt-4 text-3xl font-black sm:text-4xl">
              FEST COUPON
            </h2>

            <p className="relative mt-2 text-sm text-blue-100">
              Your order. Your campus. Your experience.
            </p>

            <div className="relative mt-6 inline-flex rounded-full border border-white/30 bg-white/10 px-4 py-2 text-xs font-bold uppercase tracking-wider">
              Payment Verified
            </div>
          </div>

          <div className="p-6 sm:p-8">
            <div className="text-center">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-gray-500">
                Your unique coupon code
              </p>

              <div className="mt-3 rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50 px-4 py-6">
                <p className="break-all text-3xl font-black tracking-wider text-blue-950 sm:text-4xl">
                  {coupon.coupon_code}
                </p>
              </div>

              <p className="mt-3 text-sm text-gray-500">
                Show this coupon to the stall staff when collecting your order.
              </p>
            </div>

            <div className="mt-7 grid grid-cols-2 gap-4 border-t border-gray-200 pt-6">
              <div>
                <p className="text-xs font-semibold uppercase text-gray-500">
                  Order number
                </p>
                <p className="mt-1 text-lg font-extrabold text-gray-950">
                  #{coupon.order_number}
                </p>
              </div>

              <div className="text-right">
                <p className="text-xs font-semibold uppercase text-gray-500">
                  Paid amount
                </p>
                <p className="mt-1 text-lg font-extrabold text-gray-950">
                  ₹{Number(coupon.total_amount).toFixed(2)}
                </p>
              </div>
            </div>

            <div className="mt-6 rounded-xl bg-amber-50 p-4 text-sm leading-6 text-amber-950">
              <p className="font-bold">Important</p>
              <p className="mt-1">
                Keep this coupon code safe. Show it to the relevant stall
                staff at the event when collecting your order.
              </p>
            </div>
          </div>

          <div className="border-t border-gray-200 bg-gray-50 px-6 py-4 text-center">
            <p className="text-xs font-semibold text-gray-500">
              CAMPUSKART2026 · CAMPUS MARKETPLACE
            </p>
          </div>
        </section>

        <button
          type="button"
          onClick={() => router.push("/stalls")}
          className="mt-7 w-full rounded-xl bg-blue-700 px-5 py-4 font-extrabold text-white transition hover:bg-blue-800"
        >
          Back to Marketplace
        </button>
      </div>
    </main>
  );
}
