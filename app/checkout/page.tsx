
"use client";

import { useEffect, useState } from "react";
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

  // Supports both flat cart items and nested product cart items.
  function normalizeCartItem(item: any): CartItem | null {
    const product = item?.product ?? item;

    const id =
      product?.id ??
      item?.product_id ??
      item?.id;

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

  // Load cart from localStorage.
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

  const totalAmount = cart.reduce(
    (total, item) => total + item.price * item.quantity,
    0
  );

  const totalItems = cart.reduce(
    (total, item) => total + item.quantity,
    0
  );

  // Place the combined order.
  async function handlePlaceOrder(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    if (loading) return;

    setError("");

    if (cart.length === 0) {
      setError("Your cart is empty.");
      return;
    }

    if (!customerName.trim()) {
      setError("Please enter your full name.");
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
          customer_email: customerEmail.trim() || null,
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

      // Save order details for the payment page.
      sessionStorage.setItem(
        "campuskart-pending-order",
        JSON.stringify(order)
      );

      // Clear the cart only after successful order creation.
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
    <main className="min-h-screen bg-gray-50 px-4 py-10">
      <div className="max-w-3xl mx-auto">

        <button
          type="button"
          onClick={() => router.push("/stalls")}
          className="text-sm text-blue-600 hover:underline mb-6"
        >
          ← Back to marketplace
        </button>

        <h1 className="text-3xl font-bold text-gray-900">
          Checkout
        </h1>

        <p className="text-gray-600 mt-2 mb-8">
          Enter your details to place your CampusKart order.
        </p>

        {cart.length === 0 ? (
          <div className="bg-white rounded-xl p-8 shadow-sm">
            <h2 className="text-xl font-semibold text-gray-900">
              Your cart is empty
            </h2>

            <p className="text-gray-600 mt-2">
              Add some products before proceeding to checkout.
            </p>

            {error && (
              <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg mt-4">
                {error}
              </p>
            )}

            <button
              type="button"
              onClick={() => router.push("/stalls")}
              className="mt-5 bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg"
            >
              Browse stalls
            </button>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">

            {/* ORDER SUMMARY */}
            <section className="bg-white rounded-xl p-6 shadow-sm">
              <h2 className="text-xl font-semibold text-gray-900 mb-5">
                Your order
              </h2>

              <div className="space-y-4">
                {cart.map((item, index) => (
                  <div
                    key={`${item.id}-${index}`}
                    className="flex justify-between gap-4 border-b pb-3"
                  >
                    <div>
                      <p className="font-medium text-gray-900">
                        {item.name}
                      </p>

                      <p className="text-sm text-gray-500">
                        {item.stallName} · Qty: {item.quantity}
                      </p>

                      <p className="text-sm text-gray-500">
                        ₹{item.price.toFixed(2)} each
                      </p>
                    </div>

                    <p className="font-semibold text-gray-900 whitespace-nowrap">
                      ₹{(item.price * item.quantity).toFixed(2)}
                    </p>
                  </div>
                ))}
              </div>

              <div className="border-t mt-5 pt-4 flex justify-between gap-3">
                <span className="font-semibold text-gray-900">
                  Total ({totalItems} items)
                </span>

                <span className="text-xl font-bold text-gray-900">
                  ₹{totalAmount.toFixed(2)}
                </span>
              </div>

              <p className="text-xs text-gray-500 mt-3">
                One combined payment for all selected stalls.
              </p>
            </section>

            {/* CUSTOMER DETAILS */}
            <section className="bg-white rounded-xl p-6 shadow-sm">
              <h2 className="text-xl font-semibold text-gray-900 mb-5">
                Customer details
              </h2>

              <form
                onSubmit={handlePlaceOrder}
                className="space-y-4"
              >
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Full name *
                  </label>

                  <input
                    required
                    type="text"
                    maxLength={100}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full border border-gray-300 rounded-lg px-3 py-3 text-gray-900 outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Mobile number *
                  </label>

                  <input
                    required
                    type="tel"
                    maxLength={20}
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Enter your mobile number"
                    className="w-full border border-gray-300 rounded-lg px-3 py-3 text-gray-900 outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Email (optional)
                  </label>

                  <input
                    type="email"
                    maxLength={254}
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="Enter your email"
                    className="w-full border border-gray-300 rounded-lg px-3 py-3 text-gray-900 outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {error && (
                  <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading || cart.length === 0}
                  className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white font-semibold py-3 rounded-lg transition"
                >
                  {loading
                    ? "Creating your order..."
                    : "Continue to payment"}
                </button>

                <p className="text-xs text-gray-500 text-center">
                  Your order will remain pending until the college
                  verifies your payment.
                </p>
              </form>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
