
"use client";

import Brand from "@/components/brand";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type CartItem = {
  id: string;
  name: string;
  price: number;
  quantity: number;
  stallId: string;
  stallName: string;
  image?: string;
};

export default function CheckoutPage() {
  const router = useRouter();

  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [cartLoaded, setCartLoaded] = useState(false);

  function normalizeCartItem(item: any): CartItem | null {
    const product = item?.product ?? item;

    const id = product?.id ?? item?.product_id ?? item?.id;
    const name = product?.name ?? item?.name;
    const price = Number(product?.price ?? item?.price);
    const quantity = Number(item?.quantity ?? 1);

    const stallId =
      product?.stallId ??
      product?.stall_id ??
      item?.stallId ??
      item?.stall_id;

    const stallName =
      product?.stallName ??
      product?.stall_name ??
      product?.stall?.stall_name ??
      item?.stallName ??
      item?.stall_name ??
      "Stall";

    const image =
      product?.image ??
      product?.image_url ??
      item?.image;

    if (
      typeof id !== "string" ||
      !id ||
      typeof name !== "string" ||
      !name ||
      !Number.isFinite(price) ||
      price < 0 ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 99 ||
      typeof stallId !== "string" ||
      !stallId
    ) {
      return null;
    }

    return {
      id,
      name,
      price,
      quantity,
      stallId,
      stallName,
      image,
    };
  }

  useEffect(() => {
    try {
      const savedCart = localStorage.getItem("campuskart-cart");

      if (!savedCart) {
        setCart([]);
        return;
      }

      const parsedCart = JSON.parse(savedCart);

      if (!Array.isArray(parsedCart)) {
        throw new Error("Invalid cart format.");
      }

      const normalizedCart = parsedCart.map(normalizeCartItem);

      if (normalizedCart.some((item) => item === null)) {
        setError(
          "Some cart items could not be loaded. Please return to the marketplace and add your products again."
        );
        setCart([]);
        return;
      }

      setCart(normalizedCart as CartItem[]);
    } catch {
      setError(
        "Unable to load your cart. Please return to the marketplace and try again."
      );
      setCart([]);
    } finally {
      setCartLoaded(true);
    }
  }, []);

  const stallIds = [...new Set(cart.map((item) => item.stallId))];

  const hasMultipleStalls = stallIds.length > 1;

  const currentStallName =
    cart.length > 0 ? cart[0].stallName : "";

  const totalAmount = cart.reduce(
    (total, item) => total + item.price * item.quantity,
    0
  );

  const totalItems = cart.reduce(
    (total, item) => total + item.quantity,
    0
  );

  function clearCartAndBrowse() {
    localStorage.removeItem("campuskart-cart");
    setCart([]);
    setError("");
    router.push("/stalls");
  }

  async function handlePlaceOrder(
    e: FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    if (loading) return;

    setError("");

    if (cart.length === 0) {
      setError("Your cart is empty.");
      return;
    }

    if (hasMultipleStalls) {
      setError(
        "You can purchase products from only one stall per order. Please clear your cart and select products from one stall."
      );
      return;
    }

    if (!customerName.trim()) {
      setError("Please enter your full name.");
      return;
    }

    if (!customerEmail.trim()) {
      setError("Email is required to receive your coupon.");
      return;
    }

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())
    ) {
      setError("Please enter a valid email address.");
      return;
    }

    if (!customerPhone.trim()) {
      setError("Please enter your mobile number.");
      return;
    }

    if (!/^[0-9+\-\s()]{7,20}$/.test(customerPhone.trim())) {
      setError("Please enter a valid mobile number.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          customer_name: customerName.trim(),
          customer_phone: customerPhone.trim(),
          customer_email: customerEmail.trim(),
          items: cart.map((item) => ({
            product_id: item.id,
            quantity: item.quantity,
          })),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success || !result.order) {
        throw new Error(
          result.error || "Unable to create your order."
        );
      }

      const order = result.order;

      if (
        !order.order_id ||
        !order.order_number ||
        !order.tracking_token ||
        order.total_amount === undefined
      ) {
        throw new Error(
          "The server returned incomplete order details. Please contact the event team before trying again."
        );
      }

      sessionStorage.setItem(
        "campuskart-pending-order",
        JSON.stringify(order)
      );

      localStorage.removeItem("campuskart-cart");

      router.push("/payment");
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

  if (!cartLoaded) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-gray-50">
        <p className="text-gray-600">Loading your checkout...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8 sm:py-12">
      <div className="max-w-5xl mx-auto">
        <div className="mb-6"><Brand /></div>

        <button
          type="button"
          onClick={() => router.push("/stalls")}
          className="text-sm font-medium text-blue-700 hover:underline mb-6"
        >
          ← Back to marketplace
        </button>

        <div className="mb-8">
          <p className="text-sm font-semibold tracking-widest text-blue-700 uppercase">
            CampusKart Marketplace
          </p>

          <h1 className="text-3xl sm:text-4xl font-bold text-gray-950 mt-2">
            Checkout
          </h1>

          <p className="text-gray-600 mt-2">
            Complete your details to place your order.
          </p>
        </div>

        {cart.length === 0 ? (
          <div className="bg-white rounded-2xl p-7 sm:p-10 shadow-sm border border-gray-200">
            <div className="text-4xl mb-4">🛒</div>

            <h2 className="text-xl font-bold text-gray-900">
              Your cart is empty
            </h2>

            <p className="text-gray-600 mt-2">
              Explore the marketplace and add some products.
            </p>

            {error && (
              <p className="text-sm text-red-700 bg-red-50 p-3 rounded-lg mt-4">
                {error}
              </p>
            )}

            <button
              type="button"
              onClick={() => router.push("/stalls")}
              className="mt-6 bg-blue-700 hover:bg-blue-800 text-white px-6 py-3 rounded-xl font-semibold"
            >
              Explore marketplace
            </button>
          </div>
        ) : (
          <>
            {hasMultipleStalls && (
              <div className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-5">
                <h2 className="font-bold text-amber-950">
                  Your cart contains products from multiple stalls
                </h2>

                <p className="text-sm text-amber-900 mt-2">
                  CampusKart currently allows one stall per order.
                  You can purchase from one stall, complete that
                  order, and then shop at another stall separately.
                </p>

                <button
                  type="button"
                  onClick={clearCartAndBrowse}
                  className="mt-4 bg-amber-900 hover:bg-amber-950 text-white px-5 py-3 rounded-xl font-semibold"
                >
                  Clear cart and choose a stall
                </button>
              </div>
            )}

            <div className="grid gap-6 lg:grid-cols-2">

              {/* ORDER SUMMARY */}
              <section className="bg-white rounded-2xl p-5 sm:p-7 shadow-sm border border-gray-200 h-fit">
                <h2 className="text-xl font-bold text-gray-950">
                  Your order
                </h2>

                <div className="mt-2 mb-5 rounded-xl bg-blue-50 p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
                    Selected stall
                  </p>

                  <p className="font-bold text-blue-950 mt-1">
                    {hasMultipleStalls
                      ? "Multiple stalls selected"
                      : currentStallName}
                  </p>
                </div>

                <div className="space-y-4">
                  {cart.map((item, index) => (
                    <div
                      key={`${item.id}-${index}`}
                      className="flex justify-between gap-4 border-b border-gray-100 pb-4"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-gray-900">
                          {item.name}
                        </p>

                        <p className="text-sm text-gray-500 mt-1">
                          {item.stallName} · Qty: {item.quantity}
                        </p>

                        <p className="text-sm text-gray-500">
                          ₹{item.price.toFixed(2)} each
                        </p>
                      </div>

                      <p className="font-bold text-gray-900 whitespace-nowrap">
                        ₹{(item.price * item.quantity).toFixed(2)}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="border-t border-gray-200 mt-5 pt-5 flex justify-between gap-3">
                  <span className="font-semibold text-gray-800">
                    Total ({totalItems} items)
                  </span>

                  <span className="text-2xl font-bold text-gray-950">
                    ₹{totalAmount.toFixed(2)}
                  </span>
                </div>

                <p className="text-xs text-gray-500 mt-4">
                  One order and one coupon for this stall. Your
                  coupon will become valid only after payment
                  verification by the event administrator.
                </p>
              </section>

              {/* CUSTOMER DETAILS */}
              <section className="bg-white rounded-2xl p-5 sm:p-7 shadow-sm border border-gray-200">
                <h2 className="text-xl font-bold text-gray-950 mb-2">
                  Customer details
                </h2>

                <p className="text-sm text-gray-600 mb-6">
                  Your email will be used to deliver your verified
                  purchase coupon.
                </p>

                <form
                  onSubmit={handlePlaceOrder}
                  className="space-y-5"
                >
                  <div>
                    <label className="block text-sm font-semibold text-gray-800 mb-2">
                      Full name *
                    </label>

                    <input
                      required
                      type="text"
                      maxLength={100}
                      autoComplete="name"
                      value={customerName}
                      onChange={(e) =>
                        setCustomerName(e.target.value)
                      }
                      placeholder="Enter your full name"
                      className="w-full border border-gray-300 rounded-xl px-4 py-3 text-gray-900 outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-800 mb-2">
                      Email address *
                    </label>

                    <input
                      required
                      type="email"
                      maxLength={254}
                      autoComplete="email"
                      value={customerEmail}
                      onChange={(e) =>
                        setCustomerEmail(e.target.value)
                      }
                      placeholder="you@example.com"
                      className="w-full border border-gray-300 rounded-xl px-4 py-3 text-gray-900 outline-none focus:ring-2 focus:ring-blue-600"
                    />

                    <p className="text-xs text-gray-500 mt-2">
                      Your coupon will be emailed after successful
                      payment verification.
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-800 mb-2">
                      Mobile number *
                    </label>

                    <input
                      required
                      type="tel"
                      maxLength={20}
                      autoComplete="tel"
                      value={customerPhone}
                      onChange={(e) =>
                        setCustomerPhone(e.target.value)
                      }
                      placeholder="Enter your mobile number"
                      className="w-full border border-gray-300 rounded-xl px-4 py-3 text-gray-900 outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>

                  {error && (
                    <div className="text-sm text-red-800 bg-red-50 border border-red-200 p-4 rounded-xl">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={
                      loading ||
                      cart.length === 0 ||
                      hasMultipleStalls
                    }
                    className="w-full bg-blue-700 hover:bg-blue-800 disabled:bg-gray-400 disabled:cursor-not-allowed text-white font-bold py-4 rounded-xl transition"
                  >
                    {loading
                      ? "Creating your order..."
                      : hasMultipleStalls
                        ? "Choose one stall to continue"
                        : "Continue to payment"}
                  </button>

                  <p className="text-xs text-gray-500 text-center leading-relaxed">
                    Payment remains pending until the event
                    administrator verifies your UPI transaction.
                    Your coupon is issued after verification.
                  </p>
                </form>
              </section>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
