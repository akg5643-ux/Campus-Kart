"use client";

import Brand from "@/components/brand";

import { useEffect, useState, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

type Product = {
  id: string;
  name: string;
  price: number;
  stall_id: string;
  stallName?: string;
  image_url?: string | null;
  image_urls?: string[] | null;
};

type CartItem = {
  product: Product;
  quantity: number;
};

export default function CartPage() {
  const router = useRouter();
  const [cart, setCart] = useState<CartItem[]>([]);
  const cartRef = useRef<CartItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [checking, setChecking] = useState(false);
  const [unavailable, setUnavailable] = useState<string[]>([]);
  const [availabilityError, setAvailabilityError] = useState("");
  async function proceed() {
    setChecking(true); setAvailabilityError("");
    try {
      const {data,error} = await createClient().from("products").select("id,is_available").in("id",cart.map(i=>i.product.id));
      if(error) throw error;
      const missing=cart.filter(i=>!data?.some(p=>p.id===i.product.id && p.is_available)).map(i=>i.product.id);
      setUnavailable(missing);
      if(missing.length) {setAvailabilityError("Some products are unavailable. Remove them before checkout.");return;}
      router.push("/checkout");
    } catch {setAvailabilityError("Unable to verify availability. Please retry.");} finally {setChecking(false);}
  }

  useEffect(() => {
    try {
      const saved = localStorage.getItem("campuskart-cart");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const normalized = parsed.map((item: any) => {
            if (item?.product) return item;

            return {
              product: {
                id: item.id,
                name: item.name,
                price: Number(item.price),
                stall_id: item.stallId || item.stall_id,
                stallName: item.stallName || item.stall_name || "Campus Stall",
                image_url: item.image || item.image_url || null,
              },
              quantity: Number(item.quantity || 1),
            };
          });

          const valid = normalized.filter(item => item?.product?.id && item?.product?.stall_id && Number.isInteger(item.quantity) && item.quantity > 0);
          cartRef.current = valid;
          setCart(valid);
        }
      }
    } catch {
      localStorage.removeItem("campuskart-cart");
    } finally {
      setLoaded(true);
    }
  }, []);

  function saveCart(next: CartItem[]) {
    try {
      localStorage.setItem("campuskart-cart", JSON.stringify(next));
      cartRef.current = next;
      setCart(next);
    } catch { setAvailabilityError("Unable to save your cart. Please retry."); }
  }

  useEffect(() => {
    if (!loaded || !cart.length) { setUnavailable([]); return; }
    let active = true;
    const check = async () => {
      const {data,error} = await createClient().from("products").select("id,is_available").in("id",cart.map(i=>i.product.id));
      if (active && !error) setUnavailable(cart.filter(i=>!data?.some(p=>p.id===i.product.id && p.is_available)).map(i=>i.product.id));
    };
    void check();
    const timer = window.setInterval(check, 15000);
    return () => { active = false; window.clearInterval(timer); };
  }, [cart, loaded]);

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const totalAmount = cart.reduce(
    (sum, item) => sum + Number(item.product.price) * item.quantity,
    0,
  );

  const stallIds = Array.from(
    new Set(cart.map((item) => item.product.stall_id)),
  );
  const hasMultipleStalls = stallIds.length > 1;

  function changeQuantity(productId: string, change: number) {
    saveCart(
      cartRef.current
        .map((item) =>
          item.product.id === productId
            ? { ...item, quantity: Math.min(99, item.quantity + change) }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  }

  function removeItem(productId: string) {
    saveCart(
      cartRef.current.filter((item) => item.product.id !== productId),
    );
  }

  function clearCart() {
    saveCart([]);
  }

  if (!loaded) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#fffaf2]">
        <p className="font-semibold text-gray-600">Loading your cart...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#fffaf2] text-[#25201c]">
      <header className="border-b border-orange-100 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Brand />
          <button
            onClick={() => router.push("/stalls")}
            className="text-sm font-bold text-gray-600 hover:text-orange-600"
          >
            ← Continue shopping
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-9 sm:px-6 sm:py-14">
        <div className="mb-9">
          <p className="text-xs font-black uppercase tracking-[0.2em] text-orange-600">
            Almost yours
          </p>
          <h1 className="mt-2 text-3xl font-black sm:text-4xl">
            Your shopping cart
          </h1>
          <p className="mt-2 text-gray-500">
            Review your picks before moving to checkout.
          </p>
        </div>

        {cart.length === 0 ? (
          <section className="rounded-3xl border border-orange-100 bg-white px-6 py-16 text-center shadow-sm">
            <div className="text-6xl">🛒</div>
            <h2 className="mt-5 text-2xl font-black">Your cart is empty</h2>
            <p className="mt-2 text-gray-500">
              Looks like you haven’t picked anything yet. Explore the campus
              stalls!
            </p>
            <button
              onClick={() => router.push("/stalls")}
              className="mt-7 rounded-full bg-orange-500 px-7 py-4 font-bold text-white transition hover:bg-orange-600"
            >
              Explore marketplace →
            </button>
          </section>
        ) : (
          <div className="grid items-start gap-7 lg:grid-cols-[1fr_360px]">
            <section className="rounded-3xl border border-orange-100 bg-white p-4 shadow-sm sm:p-7">
              <div className="mb-5 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-black">Your items</h2>
                  <p className="mt-1 text-sm text-gray-500">
                    {totalItems} {totalItems === 1 ? "item" : "items"} in your
                    cart
                  </p>
                </div>
                <button
                  onClick={clearCart}
                  className="text-sm font-bold text-red-500 hover:text-red-700"
                >
                  Clear cart
                </button>
              </div>

              {cart.map((item) => {
                const product = item.product;
                const image =
                  product.image_urls?.[0] || product.image_url || null;

                return (
                  <article
                    key={product.id}
                    className="flex flex-col gap-4 border-t border-gray-100 py-5 sm:flex-row sm:items-center"
                  >
                    <div className="h-28 w-full shrink-0 overflow-hidden rounded-2xl bg-[#f4eee5] sm:h-28 sm:w-28">
                      {image ? (
                        <img
                          src={image}
                          alt={product.name}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-4xl">
                          🍽️
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="text-lg font-black">{product.name}</h3>
                      {unavailable.includes(product.id) && <p className="mt-1 text-sm font-bold text-red-700">Unavailable — remove this item</p>}
                      <p className="mt-1 text-sm text-gray-500">
                        {product.stallName || "Campus Stall"}
                      </p>
                      <p className="mt-2 font-bold text-orange-600">
                        ₹{Number(product.price).toFixed(2)}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                      <div className="flex items-center gap-3 rounded-xl border border-gray-200 p-1">
                        <button
                          onClick={() => changeQuantity(product.id, -1)}
                          className="h-9 w-9 rounded-lg font-bold hover:bg-orange-50"
                          aria-label={`Decrease ${product.name} quantity`}
                        >
                          −
                        </button>
                        <span className="min-w-5 text-center font-black">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => changeQuantity(product.id, 1)}
                          disabled={item.quantity >= 99 || unavailable.includes(product.id)}
                          className="h-9 w-9 rounded-lg font-bold hover:bg-orange-50 disabled:opacity-40"
                          aria-label={`Increase ${product.name} quantity`}
                        >
                          +
                        </button>
                      </div>

                      <div className="flex items-center gap-4">
                        <span className="font-black">
                          ₹{(Number(product.price) * item.quantity).toFixed(2)}
                        </span>
                        <button
                          onClick={() => removeItem(product.id)}
                          className="text-sm font-bold text-red-500 hover:text-red-700"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </section>

            <aside className="rounded-3xl border border-orange-100 bg-white p-6 shadow-sm lg:sticky lg:top-6">
              <h2 className="text-xl font-black">Order summary</h2>

              {availabilityError && <p role="alert" className="mb-3 text-sm font-bold text-red-700">{availabilityError} {cart.filter(i=>unavailable.includes(i.product.id)).map(i=>i.product.name).join(", ")}</p>}
              {hasMultipleStalls && (
                <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                  <p className="font-bold text-amber-900">
                    Your cart has products from different stalls.
                  </p>
                  <p className="mt-1 text-sm leading-5 text-amber-800">
                    CampusKart allows one stall per order. Remove products from
                    other stalls to continue.
                  </p>
                </div>
              )}

              <div className="mt-6 space-y-4 text-sm">
                <div className="flex justify-between text-gray-600">
                  <span>Items</span>
                  <span className="font-bold text-gray-900">{totalItems}</span>
                </div>
                <div className="flex justify-between text-gray-600">
                  <span>Subtotal</span>
                  <span className="font-bold text-gray-900">
                    ₹{totalAmount.toFixed(2)}
                  </span>
                </div>
                <div className="border-t border-dashed border-gray-200 pt-4">
                  <div className="flex items-center justify-between">
                    <span className="font-black">Total</span>
                    <span className="text-2xl font-black text-orange-600">
                      ₹{totalAmount.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>

              <button
                onClick={proceed}
                disabled={checking || cart.length === 0 || hasMultipleStalls}
                className="mt-7 w-full rounded-2xl bg-orange-500 py-4 font-black text-white shadow-lg shadow-orange-100 transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:bg-gray-300 disabled:shadow-none"
              >
                {checking ? "Checking availability…" : "Proceed to checkout →"}
              </button>

              <p className="mt-4 text-center text-xs leading-5 text-gray-400">
                Secure payment through CampusKart’s payment checkout.
              </p>

              <button
                onClick={() => router.push("/stalls")}
                className="mt-5 w-full rounded-xl border border-gray-200 py-3 text-sm font-bold text-gray-700 hover:bg-gray-50"
              >
                + Add more products
              </button>
            </aside>
          </div>
        )}
      </div>

      
    </main>
  );
}
