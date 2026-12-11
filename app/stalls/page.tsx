"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Stall = {
  id: string;
  stall_name: string;
  category: string;
  description: string;
  location: string | null;
  division: string | null;
  group_number: string | null;
  group_name: string | null;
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
  stallName?: string;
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
  const [cartLoaded, setCartLoaded] = useState(false);
  const [error, setError] = useState("");
  const [selectedStall, setSelectedStall] = useState("");
  useEffect(() => {
    setSelectedStall(
      new URLSearchParams(window.location.search).get("stall") || "",
    );
  }, []);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [toast, setToast] = useState("");
  const [toastProduct, setToastProduct] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("campuskart-cart");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setCart(parsed);
      }
    } catch {
      localStorage.removeItem("campuskart-cart");
      setError(
        "Your saved cart could not be loaded. Please add your products again.",
      );
    } finally {
      setCartLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (cartLoaded) {
      localStorage.setItem("campuskart-cart", JSON.stringify(cart));
    }
  }, [cart, cartLoaded]);

  useEffect(() => {
    async function loadMarketplace() {
      try {
        const supabase = createClient();

        const { data: stallData, error: stallError } = await supabase
          .from("vendor_registrations")
          .select(
            "id, stall_name, category, description, location, division, group_number, group_name",
          )
          .eq("status", "approved")
          .order("created_at", { ascending: false });

        if (stallError) throw stallError;

        const approvedStalls = stallData || [];
        setStalls(approvedStalls);

        if (approvedStalls.length) {
          const { data: productData, error: productError } = await supabase
            .from("products")
            .select(
              "id, stall_id, name, description, price, image_url, image_urls, is_available",
            )
            .in(
              "stall_id",
              approvedStalls.map((stall) => stall.id),
            )
            .order("created_at", { ascending: false });

          if (productError) throw productError;
          setProducts(productData || []);
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load the marketplace. Please refresh.",
        );
      } finally {
        setLoading(false);
      }
    }

    loadMarketplace();
  }, []);

  const categories = useMemo(
    () => [
      "All",
      ...Array.from(
        new Set(stalls.map((stall) => stall.category).filter(Boolean)),
      ),
    ],
    [stalls],
  );

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const filteredStalls = stalls
    .map((stall) => ({
      ...stall,
      products: products.filter((product) => {
        const matchesStall = product.stall_id === stall.id;
        const matchesSearch =
          !search ||
          product.name.toLowerCase().includes(search.toLowerCase()) ||
          stall.stall_name.toLowerCase().includes(search.toLowerCase()) ||
          (product.description || "")
            .toLowerCase()
            .includes(search.toLowerCase());

        return matchesStall && matchesSearch;
      }),
    }))
    .filter((stall) => {
      const categoryMatch =
        selectedCategory === "All" || stall.category === selectedCategory;
      const hasSearchMatch =
        !search ||
        stall.products.length > 0 ||
        stall.stall_name.toLowerCase().includes(search.toLowerCase());
      return (
        categoryMatch &&
        hasSearchMatch &&
        (!selectedStall || stall.id === selectedStall)
      );
    });

  function showMessage(message: string, productName = "") {
    setToast(message);
    setToastProduct(productName);
    window.setTimeout(() => {
      setToast("");
      setToastProduct("");
    }, 4000);
  }

  function addToCart(product: Product, stallName: string) {
    if (!product.is_available) return;

    const differentStall = cart.some(
      (item) => item.product.stall_id !== product.stall_id,
    );

    if (differentStall) {
      showMessage(
        "Your cart already has items from another stall. Complete that order first.",
      );
      return;
    }

    const productWithStall = { ...product, stallName };

    setCart((current) => {
      const existing = current.find((item) => item.product.id === product.id);

      if (existing) {
        if (existing.quantity >= 99) return current;
        return current.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item,
        );
      }

      return [...current, { product: productWithStall, quantity: 1 }];
    });

    showMessage("Added to your cart", product.name);
  }

  if (loading || !cartLoaded) {
    return (
      <main className="min-h-screen bg-[#fffaf2] flex items-center justify-center">
        <div className="text-center">
          <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-4 border-orange-200 border-t-orange-600" />
          <p className="font-semibold text-gray-700">
            Setting up the campus marketplace...
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#fffaf2] text-[#24201d]">
      <header className="sticky top-0 z-40 border-b border-orange-100 bg-[#fffaf2]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
          <a href="/" className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-orange-500 text-2xl text-white shadow-lg shadow-orange-200">
              🛍️
            </span>
            <span>
              <span className="block text-lg font-black tracking-tight">
                CampusKart
              </span>
              <span className="block text-xs font-semibold text-gray-500">
                CAMPUS MARKETPLACE
              </span>
            </span>
          </a>

          <button
            onClick={() => router.push("/cart")}
            className="relative flex items-center gap-2 rounded-full bg-[#24201d] px-4 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-orange-600"
          >
            <span>🛒</span>
            <span className="hidden sm:inline">My Cart</span>
            <span className="rounded-full bg-orange-500 px-2 py-0.5 text-xs">
              {cartCount}
            </span>
          </button>
        </div>
      </header>

      <section className="relative overflow-hidden bg-[#25201c]">
        <div className="absolute -right-20 -top-24 h-80 w-80 rounded-full bg-orange-500/20 blur-3xl" />
        <div className="absolute -bottom-28 left-1/3 h-72 w-72 rounded-full bg-yellow-400/10 blur-3xl" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-8 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-2">
          <div>
            <span className="inline-flex rounded-full border border-orange-300/30 bg-orange-400/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.2em] text-orange-300">
              Your campus. Your community.
            </span>
            <h1 className="mt-6 max-w-2xl text-4xl font-black leading-tight text-white sm:text-5xl lg:text-6xl">
              Discover. Shop.
              <span className="block text-orange-400">Celebrate campus.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-gray-300 sm:text-lg">
              Explore student-run stalls, discover something delicious, and
              support the creators on your campus.
            </p>
            <a
              href="#explore"
              className="mt-8 inline-flex items-center gap-3 rounded-full bg-orange-500 px-7 py-4 font-bold text-white shadow-xl shadow-orange-950/30 transition hover:-translate-y-0.5 hover:bg-orange-400"
            >
              Explore stalls <span>↓</span>
            </a>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <div className="flex min-h-44 flex-col justify-between rounded-3xl bg-orange-500 p-5 text-white sm:min-h-52 sm:p-7">
              <span className="text-4xl sm:text-5xl">🍔</span>
              <div>
                <p className="text-2xl font-black sm:text-3xl">Good food</p>
                <p className="mt-1 text-sm text-orange-100">
                  Made by campus creators
                </p>
              </div>
            </div>
            <div className="mt-8 flex min-h-44 flex-col justify-between rounded-3xl bg-[#f4c95d] p-5 text-[#332718] sm:min-h-52 sm:p-7">
              <span className="text-4xl sm:text-5xl">🎨</span>
              <div>
                <p className="text-2xl font-black sm:text-3xl">Unique finds</p>
                <p className="mt-1 text-sm text-[#624b25]">
                  Discover student talent
                </p>
              </div>
            </div>
            <div className="flex min-h-36 flex-col justify-between rounded-3xl bg-[#e9dfd0] p-5 text-[#332718] sm:min-h-44 sm:p-7">
              <span className="text-4xl">🥤</span>
              <p className="text-xl font-black sm:text-2xl">Fresh moments</p>
            </div>
            <div className="mt-6 flex min-h-36 flex-col justify-between rounded-3xl border border-white/10 bg-[#39312a] p-5 text-white sm:min-h-44 sm:p-7">
              <span className="text-4xl">🎉</span>
              <p className="text-xl font-black sm:text-2xl">Fest vibes</p>
            </div>
          </div>
        </div>
      </section>

      <section
        id="explore"
        className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16"
      >
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-black uppercase tracking-[0.2em] text-orange-600">
              The marketplace
            </p>
            <h2 className="mt-2 text-3xl font-black sm:text-4xl">
              Find your next favourite
            </h2>
            <p className="mt-2 text-gray-600">
              Browse stalls and discover what’s happening around campus.
            </p>
          </div>
          <div className="w-full sm:max-w-sm">
            <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-gray-500">
              Search marketplace
            </label>
            <div className="flex items-center gap-3 rounded-2xl border border-orange-100 bg-white px-4 py-3 shadow-sm focus-within:border-orange-400">
              <span>🔎</span>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search stalls or products..."
                className="w-full bg-transparent text-sm text-gray-900 outline-none placeholder:text-gray-400"
              />
            </div>
          </div>
        </div>

        <div className="mt-7 flex gap-2 overflow-x-auto pb-3">
          {categories.map((category) => (
            <button
              key={category}
              onClick={() => setSelectedCategory(category)}
              className={`shrink-0 rounded-full px-5 py-3 text-sm font-bold transition ${
                selectedCategory === category
                  ? "bg-[#25201c] text-white shadow-md"
                  : "border border-orange-100 bg-white text-gray-700 hover:border-orange-300 hover:text-orange-700"
              }`}
            >
              {category === "All" ? "✨ All stalls" : category}
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {selectedStall && (
          <button
            onClick={() => setSelectedStall("")}
            className="mt-4 font-bold text-orange-700"
          >
            ← Show all stalls
          </button>
        )}
        {filteredStalls.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-orange-100 bg-white px-6 py-16 text-center shadow-sm">
            <div className="text-5xl">🏪</div>
            <h3 className="mt-5 text-2xl font-black">
              {stalls.length === 0
                ? "The stalls are getting ready!"
                : "No matching stalls found"}
            </h3>
            <p className="mx-auto mt-2 max-w-md text-gray-500">
              {stalls.length === 0
                ? "Approved campus stalls and their products will appear here. Check back soon."
                : "Try another search or choose a different category."}
            </p>
            {stalls.length > 0 && (
              <button
                onClick={() => {
                  setSearch("");
                  setSelectedCategory("All");
                }}
                className="mt-5 rounded-full bg-orange-500 px-6 py-3 font-bold text-white"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="mt-9 space-y-12">
            {filteredStalls.map((stall, index) => (
              <section
                key={stall.id}
                className="overflow-hidden rounded-3xl border border-orange-100 bg-white shadow-sm"
              >
                <div className="flex flex-col gap-4 bg-[#f4eadb] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
                  <div>
                    <span className="inline-flex rounded-full bg-white px-3 py-1.5 text-xs font-black uppercase tracking-wider text-orange-700">
                      {stall.category || "Campus stall"}
                    </span>
                    <h3 className="mt-3 text-2xl font-black sm:text-3xl">
                      {stall.stall_name}
                    </h3>
                    <p className="mt-2 text-sm font-semibold text-gray-700">
                      Division {stall.division || "Not assigned"} · Group{" "}
                      {stall.group_number || "Not assigned"}
                      {stall.group_name ? ` · ${stall.group_name}` : ""}
                    </p>
                    {stall.description && (
                      <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-600">
                        {stall.description}
                      </p>
                    )}
                    {stall.location && (
                      <p className="mt-3 text-sm font-semibold text-gray-600">
                        📍 {stall.location}
                      </p>
                    )}
                  </div>
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white text-2xl shadow-sm">
                    {["🍔", "🥤", "🧁", "🎨", "🎮"][index % 5]}
                  </div>
                </div>

                <div className="p-4 sm:p-7">
                  <div className="mb-5 flex items-center justify-between">
                    <h4 className="text-lg font-black">From this stall</h4>
                    <span className="text-xs font-semibold text-gray-400">
                      {stall.products.length} products
                    </span>
                  </div>

                  {stall.products.length === 0 ? (
                    <p className="rounded-2xl bg-[#fffaf2] p-5 text-sm text-gray-500">
                      This stall has not added any products yet.
                    </p>
                  ) : (
                    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                      {stall.products.map((product) => {
                        const images = product.image_urls?.length
                          ? product.image_urls
                          : product.image_url
                            ? [product.image_url]
                            : [];

                        return (
                          <article
                            key={product.id}
                            className="group overflow-hidden rounded-2xl border border-gray-100 bg-white transition duration-300 hover:-translate-y-1 hover:border-orange-200 hover:shadow-xl"
                          >
                            <div className="relative h-52 overflow-hidden bg-[#f4eee5]">
                              {images.length > 0 ? (
                                <img
                                  src={images[0]}
                                  alt={product.name}
                                  loading="lazy"
                                  decoding="async"
                                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                                />
                              ) : (
                                <div className="flex h-full items-center justify-center text-6xl">
                                  🍽️
                                </div>
                              )}
                              <span
                                className={`absolute left-3 top-3 rounded-full px-3 py-1.5 text-xs font-black ${
                                  product.is_available
                                    ? "bg-green-100 text-green-800"
                                    : "bg-gray-900/80 text-white"
                                }`}
                              >
                                {product.is_available
                                  ? "Available"
                                  : "Sold out"}
                              </span>
                              {images.length > 1 && (
                                <span className="absolute bottom-3 right-3 rounded-full bg-black/60 px-3 py-1 text-xs font-bold text-white">
                                  +{images.length - 1} photos
                                </span>
                              )}
                            </div>

                            <div className="p-5">
                              <h5 className="text-lg font-black">
                                {product.name}
                              </h5>
                              <p className="mt-2 min-h-10 text-sm leading-5 text-gray-500">
                                {product.description ||
                                  "A campus favourite waiting to be discovered."}
                              </p>
                              <div className="mt-5 flex items-center justify-between gap-3">
                                <span className="text-2xl font-black text-orange-600">
                                  ₹{Number(product.price).toFixed(2)}
                                </span>
                                <button
                                  onClick={() =>
                                    addToCart(product, stall.stall_name)
                                  }
                                  disabled={!product.is_available}
                                  className="rounded-xl bg-[#25201c] px-4 py-3 text-sm font-bold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:bg-gray-300"
                                >
                                  {product.is_available
                                    ? "+ Add"
                                    : "Unavailable"}
                                </button>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              </section>
            ))}
          </div>
        )}
      </section>

      <footer className="bg-[#25201c] px-4 py-9 text-center text-sm text-gray-300">
        <p className="text-lg font-black text-white">CampusKart2026</p>
        <p className="mt-2">One campus. Many creators. One marketplace.</p>
        <p className="mt-4 text-xs text-gray-500">
          © 2026 CampusKart. Made for campus communities.
        </p>
      </footer>

      {toast && (
        <div className="fixed bottom-5 left-4 right-4 z-50 mx-auto max-w-md animate-in slide-in-from-bottom-4">
          <div className="rounded-2xl border border-orange-200 bg-white p-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-100 text-xl">
                ✓
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-black text-gray-900">{toast}</p>
                {toastProduct && (
                  <p className="mt-1 truncate text-sm text-gray-500">
                    {toastProduct}
                  </p>
                )}
                <button
                  onClick={() => router.push("/cart")}
                  className="mt-3 text-sm font-black text-orange-600 hover:text-orange-700"
                >
                  View Cart →
                </button>
              </div>
              <button
                onClick={() => setToast("")}
                className="px-2 text-gray-400 hover:text-gray-900"
                aria-label="Close notification"
              >
                ✕
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
