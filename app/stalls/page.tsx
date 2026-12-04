
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Stall = {
  id: string;
  stall_name: string;
  category: string;
  description: string;
  location: string | null;
};

type Product = {
  id: string;
  stall_id: string;
  name: string;
  description: string;
  price: number;
  image_url: string | null;
  image_urls: string[] | null;
  is_available: boolean;
};

type CartItem = {
  product: Product;
  quantity: number;
};

export default function StallsPage() {
  const router = useRouter();

  const [stalls, setStalls] = useState<Stall[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCart, setShowCart] = useState(false);
  const [cartLoaded, setCartLoaded] = useState(false);

  // Load the saved cart.
  useEffect(() => {
    try {
      const savedCart = localStorage.getItem("campuskart-cart");

      if (savedCart) {
        const parsedCart = JSON.parse(savedCart);

        if (Array.isArray(parsedCart)) {
          setCart(parsedCart);
        }
      }
    } catch {
      localStorage.removeItem("campuskart-cart");
      setError("Unable to load your saved cart. Please add your products again.");
    } finally {
      setCartLoaded(true);
    }
  }, []);

  // Save the cart only after the initial cart has loaded.
  useEffect(() => {
    if (!cartLoaded) return;

    localStorage.setItem("campuskart-cart", JSON.stringify(cart));
  }, [cart, cartLoaded]);

  // Load approved stalls and their products.
  useEffect(() => {
    async function loadMarketplace() {
      try {
        const supabase = createClient();

        const { data: stallData, error: stallError } = await supabase
          .from("vendor_registrations")
          .select("id, stall_name, category, description, location")
          .eq("status", "approved")
          .order("created_at", { ascending: false });

        if (stallError) {
          setError(stallError.message);
          return;
        }

        const approvedStalls = stallData || [];
        setStalls(approvedStalls);

        if (approvedStalls.length > 0) {
          const stallIds = approvedStalls.map((stall) => stall.id);

          const { data: productData, error: productError } =
            await supabase
              .from("products")
              .select(
                "id, stall_id, name, description, price, image_url, image_urls, is_available"
              )
              .in("stall_id", stallIds)
              .order("created_at", { ascending: false });

          if (productError) {
            setError(productError.message);
          } else {
            setProducts(productData || []);
          }
        }
      } catch {
        setError("Unable to load the marketplace. Please refresh the page.");
      } finally {
        setLoading(false);
      }
    }

    loadMarketplace();
  }, []);

  // Add a product to the cart.
  function addToCart(product: Product) {
    if (!product.is_available) return;

    setCart((currentCart) => {
      const existing = currentCart.find(
        (item) => item.product.id === product.id
      );

      if (existing) {
        if (existing.quantity >= 99) return currentCart;

        return currentCart.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [...currentCart, { product, quantity: 1 }];
    });

    setShowCart(true);
  }

  // Increase or decrease quantity.
  function changeQuantity(productId: string, change: number) {
    setCart((currentCart) =>
      currentCart
        .map((item) =>
          item.product.id === productId
            ? {
                ...item,
                quantity: Math.min(99, item.quantity + change),
              }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }

  // Remove a product.
  function removeFromCart(productId: string) {
    setCart((currentCart) =>
      currentCart.filter((item) => item.product.id !== productId)
    );
  }

  // Cart totals.
  const cartCount = cart.reduce(
    (total, item) => total + item.quantity,
    0
  );

  const cartTotal = cart.reduce(
    (total, item) =>
      total + Number(item.product.price) * item.quantity,
    0
  );

  // Navigate to checkout.
  function goToCheckout() {
    if (cart.length === 0) return;

    router.push("/checkout");
  }

  if (loading || !cartLoaded) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-gray-50">
        <p className="text-gray-600">
          Loading campus marketplace...
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 text-gray-900">
      {/* HEADER */}
      <header className="sticky top-0 z-40 border-b bg-white shadow-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <div>
            <a
              href="/"
              className="text-sm font-semibold text-indigo-600"
            >
              ← CampusKart2026
            </a>

            <h1 className="mt-1 text-2xl font-black">
              Campus Marketplace
            </h1>
          </div>

          <button
            type="button"
            onClick={() => setShowCart(!showCart)}
            className="rounded-xl bg-indigo-600 px-5 py-3 font-bold text-white hover:bg-indigo-700"
          >
            🛒 Cart ({cartCount})
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-6 py-10">
        {error && (
          <div className="mb-6 rounded-lg bg-red-50 p-4 text-red-700">
            {error}
          </div>
        )}

        {/* SHOPPING CART */}
        {showCart && (
          <section className="mb-10 rounded-2xl border bg-white p-6 shadow-lg">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-black">
                Your Shopping Cart
              </h2>

              <button
                type="button"
                onClick={() => setShowCart(false)}
                className="text-gray-500 hover:text-gray-900"
              >
                ✕ Close
              </button>
            </div>

            {cart.length === 0 ? (
              <p className="mt-6 text-gray-500">
                Your cart is empty. Add some products!
              </p>
            ) : (
              <div className="mt-6 space-y-5">
                {cart.map((item) => (
                  <div
                    key={item.product.id}
                    className="flex flex-wrap items-center justify-between gap-4 border-b pb-5"
                  >
                    <div className="min-w-0 flex-1">
                      <h3 className="font-bold">
                        {item.product.name}
                      </h3>

                      <p className="text-sm text-gray-500">
                        {stalls.find(
                          (stall) =>
                            stall.id === item.product.stall_id
                        )?.stall_name || "Campus Stall"}
                      </p>

                      <p className="mt-1 font-semibold text-indigo-700">
                        ₹{Number(item.product.price).toFixed(2)}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          changeQuantity(item.product.id, -1)
                        }
                        className="h-9 w-9 rounded-lg border font-bold"
                      >
                        −
                      </button>

                      <span className="font-bold">
                        {item.quantity}
                      </span>

                      <button
                        type="button"
                        onClick={() =>
                          changeQuantity(item.product.id, 1)
                        }
                        disabled={item.quantity >= 99}
                        className="h-9 w-9 rounded-lg border font-bold disabled:opacity-40"
                      >
                        +
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          removeFromCart(item.product.id)
                        }
                        className="ml-2 text-sm font-semibold text-red-600"
                      >
                        Remove
                      </button>
                    </div>

                    <p className="w-full text-right font-bold sm:w-auto">
                      ₹
                      {(
                        Number(item.product.price) * item.quantity
                      ).toFixed(2)}
                    </p>
                  </div>
                ))}

                <div className="flex items-center justify-between pt-3">
                  <span className="text-lg font-bold">
                    Cart Total
                  </span>

                  <span className="text-2xl font-black text-indigo-700">
                    ₹{cartTotal.toFixed(2)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={goToCheckout}
                  disabled={cart.length === 0}
                  className="w-full rounded-xl bg-indigo-600 py-4 font-bold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-600"
                >
                  Proceed to Checkout →
                </button>

                <p className="text-center text-xs text-gray-500">
                  One combined payment for products from all selected stalls.
                </p>
              </div>
            )}
          </section>
        )}

        {/* STALLS */}
        {stalls.length === 0 ? (
          <div className="rounded-2xl border bg-white p-10 text-center">
            <h2 className="text-xl font-bold">
              No approved stalls yet
            </h2>

            <p className="mt-2 text-gray-600">
              Check back soon for campus products.
            </p>
          </div>
        ) : (
          <div className="space-y-12">
            {stalls.map((stall) => {
              const stallProducts = products.filter(
                (product) => product.stall_id === stall.id
              );

              return (
                <section
                  key={stall.id}
                  className="rounded-2xl border bg-white p-6 shadow-sm"
                >
                  <div className="border-b pb-5">
                    <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                      {stall.category}
                    </span>

                    <h2 className="mt-3 text-2xl font-black">
                      {stall.stall_name}
                    </h2>

                    {stall.description && (
                      <p className="mt-2 text-gray-600">
                        {stall.description}
                      </p>
                    )}

                    {stall.location && (
                      <p className="mt-2 text-sm text-gray-500">
                        📍 {stall.location}
                      </p>
                    )}
                  </div>

                  <div className="mt-6">
                    <h3 className="mb-5 text-xl font-bold">
                      Products
                    </h3>

                    {stallProducts.length === 0 ? (
                      <p className="rounded-lg bg-gray-50 p-5 text-gray-500">
                        This stall has not added any products yet.
                      </p>
                    ) : (
                      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                        {stallProducts.map((product) => {
                          const images =
                            product.image_urls &&
                            product.image_urls.length > 0
                              ? product.image_urls
                              : product.image_url
                                ? [product.image_url]
                                : [];

                          return (
                            <article
                              key={product.id}
                              className="overflow-hidden rounded-xl border bg-white"
                            >
                              {images.length > 0 ? (
                                <div className="grid grid-cols-2 gap-1 bg-gray-100">
                                  {images.slice(0, 3).map(
                                    (image, index) => (
                                      <img
                                        key={`${image}-${index}`}
                                        src={image}
                                        alt={`${product.name} image ${index + 1}`}
                                        className={`h-40 w-full object-cover ${
                                          images.length === 1
                                            ? "col-span-2"
                                            : ""
                                        } ${
                                          images.length === 3 &&
                                          index === 0
                                            ? "row-span-2 h-full min-h-40"
                                            : ""
                                        }`}
                                      />
                                    )
                                  )}
                                </div>
                              ) : (
                                <div className="flex h-40 items-center justify-center bg-gray-100 text-gray-400">
                                  No product image
                                </div>
                              )}

                              <div className="p-5">
                                <div className="flex items-start justify-between gap-3">
                                  <h4 className="text-lg font-bold">
                                    {product.name}
                                  </h4>

                                  <span
                                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${
                                      product.is_available
                                        ? "bg-green-100 text-green-700"
                                        : "bg-red-100 text-red-700"
                                    }`}
                                  >
                                    {product.is_available
                                      ? "Available"
                                      : "Unavailable"}
                                  </span>
                                </div>

                                {product.description && (
                                  <p className="mt-2 text-sm text-gray-600">
                                    {product.description}
                                  </p>
                                )}

                                <p className="mt-4 text-2xl font-black text-indigo-700">
                                  ₹{Number(product.price).toFixed(2)}
                                </p>

                                <button
                                  type="button"
                                  onClick={() => addToCart(product)}
                                  disabled={!product.is_available}
                                  className={`mt-4 w-full rounded-xl py-3 font-bold text-white ${
                                    product.is_available
                                      ? "bg-indigo-600 hover:bg-indigo-700"
                                      : "cursor-not-allowed bg-gray-400"
                                  }`}
                                >
                                  {product.is_available
                                    ? "Add to Cart 🛒"
                                    : "Currently Unavailable"}
                                </button>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>

      {/* FOOTER */}
      <footer className="mt-10 border-t bg-white py-6 text-center text-sm text-gray-500">
        © 2026 CampusKart2026. Made for campus communities.
      </footer>
    </main>
  );
}
