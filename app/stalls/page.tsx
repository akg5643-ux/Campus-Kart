"use client";

import SiteNav from "@/components/site-nav";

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

function categoryIcon(category: string) { return ({Food:"🍔",Drinks:"🥤",Desserts:"🧁",Fashion:"🛍️",Games:"🎮",Others:"✨"} as Record<string,string>)[category] || "🏪"; }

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
        if (Array.isArray(parsed)) setCart(parsed.filter(item => item?.product?.id && item?.product?.stall_id && Number.isInteger(item.quantity) && item.quantity > 0));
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
    let active = true;
    let busy = false;
    async function loadMarketplace() {
      if (!active || busy) return;
      busy = true;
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
        if (!active) return;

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
          if (!active) return;
          setProducts(productData || []);
        } else if (active) setProducts([]);
        if (active) { setStalls(approvedStalls); setError(""); }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load the marketplace. Please refresh.",
        );
      } finally {
        busy = false;
        if (active) setLoading(false);
      }
    }

    void loadMarketplace();
    const refresh = () => { if (!document.hidden) void loadMarketplace(); };
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("focus", refresh); };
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

  async function addToCart(product: Product, stallName: string) {
    if (!product.is_available) return;
    try {
      const { data, error } = await createClient().from("products").select("is_available").eq("id", product.id).maybeSingle();
      if (error) throw error;
      if (!data?.is_available) {
        setProducts(current => current.map(p => p.id === product.id ? {...p, is_available:false} : p));
        showMessage("This product is unavailable", product.name); return;
      }
    } catch { showMessage("Could not check availability. Please try again."); return; }

    // Read the latest persisted cart after the asynchronous availability check.
    // This also prevents rapid clicks from overwriting each other.
    try {
      const saved = JSON.parse(localStorage.getItem("campuskart-cart") || "[]");
      const current: CartItem[] = Array.isArray(saved) ? saved.filter(item => item?.product?.id && item?.product?.stall_id && Number.isInteger(item.quantity) && item.quantity > 0) : [];
      if (current.some(item => item.product.stall_id !== product.stall_id)) {
        showMessage("Your cart has items from another stall. Open your cart and remove them first.");
        return;
      }
      const existing = current.find(item => item.product.id === product.id);
      if (existing && existing.quantity >= 99) { showMessage("Maximum quantity reached."); return; }
      const productWithStall = { ...product, stallName };
      const next = existing ? current.map(item => item.product.id === product.id ? {product: productWithStall, quantity: item.quantity + 1} : item) : [...current, {product: productWithStall, quantity: 1}];
      localStorage.setItem("campuskart-cart", JSON.stringify(next));
      setCart(next);
    } catch { showMessage("Unable to save your cart. Please try again."); return; }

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
    <main className="urban-market min-h-screen">
      <SiteNav cart={<button onClick={() => router.push("/cart")} className="urban-cart">Cart <span>{cartCount}</span></button>} />

      <section
        id="explore"
        className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8"
      >
        <div className="urban-market-intro">
          <div>
            <p className="text-sm font-black uppercase tracking-[0.2em] text-orange-600">
              The marketplace
            </p>
            <h2 className="urban-market-title">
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

        <div className="urban-categories">
          {categories.map((category) => (
            <button
              key={category}
              onClick={() => setSelectedCategory(category)}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold transition ${
                selectedCategory === category
                  ? "bg-[#25201c] text-white shadow-md"
                  : "border border-orange-100 bg-white text-gray-700 hover:border-orange-300 hover:text-orange-700"
              }`}
            >
              {category === "All" ? "All stalls" : `${categoryIcon(category)} ${category}`}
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
          <div className="mt-5 space-y-5">
            {filteredStalls.map((stall) => (
              <section
                key={stall.id}
                className="urban-stall"
              >
                <div className="urban-stall-head">
                  <div>
                    <span className="inline-flex rounded-full bg-white px-3 py-1.5 text-xs font-black uppercase tracking-wider text-orange-700">
                      {stall.category || "Campus stall"}
                    </span>
                    <h3 className="mt-1 text-lg font-extrabold sm:text-xl">
                      {stall.stall_name}
                    </h3>
                    <p className="mt-2 text-sm font-semibold text-gray-700">
                      Division {stall.division || "Not assigned"} · Group{" "}
                      {stall.group_number || "Not assigned"}
                      {stall.group_name ? ` · ${stall.group_name}` : ""}
                    </p>
                    {stall.description && (
                      <p className="mt-1 max-w-2xl text-xs leading-5 text-gray-600">
                        {stall.description}
                      </p>
                    )}
                    {stall.location && (
                      <p className="mt-1 text-xs font-semibold text-gray-600">
                        📍 {stall.location}
                      </p>
                    )}
                  </div>
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white text-2xl shadow-sm">
                    {categoryIcon(stall.category)}
                  </div>
                </div>

                <div className="p-3 sm:p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <h4 className="text-sm font-bold">From this stall</h4>
                    <span className="text-xs font-semibold text-gray-400">
                      {stall.products.length} products
                    </span>
                  </div>

                  {stall.products.length === 0 ? (
                    <p className="rounded-2xl bg-[#fffaf2] p-5 text-sm text-gray-500">
                      This stall has not added any products yet.
                    </p>
                  ) : (
                    <div className="urban-product-grid">
                      {stall.products.map((product) => {
                        const images = product.image_urls?.length
                          ? product.image_urls
                          : product.image_url
                            ? [product.image_url]
                            : [];

                        return (
                          <article
                            key={product.id}
                            className={`urban-product group ${!product.is_available ? "urban-unavailable" : ""}`}
                          >
                            <div className="urban-product-image relative overflow-hidden">
                              {images.length > 0 ? (
                                <img
                                  src={images[0]}
                                  alt={product.name}
                                  loading="lazy"
                                  decoding="async"
                                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                                />
                              ) : (
                                <div className="flex h-full items-center justify-center text-4xl">
                                  {categoryIcon(stall.category)}
                                </div>
                              )}
                              <span
                                className={`absolute left-2 top-2 rounded-full px-2 py-1 text-[10px] font-black ${
                                  product.is_available
                                    ? "bg-green-100 text-green-800"
                                    : "bg-gray-900/80 text-white"
                                }`}
                              >
                                {product.is_available
                                  ? "Available"
                                  : "Unavailable"}
                              </span>
                              {images.length > 1 && (
                                <span className="absolute bottom-2 left-2 rounded-full bg-black/60 px-2 py-1 text-[10px] font-bold text-white">
                                  +{images.length - 1} photos
                                </span>
                              )}
                            </div>

                            <div className="flex flex-1 flex-col p-2.5">
                              <h5 className="text-sm font-bold leading-snug">
                                {product.name}
                              </h5>
                              <p className="mt-1 line-clamp-2 text-xs leading-4 text-gray-500">
                                {product.description ||
                                  "A campus favourite waiting to be discovered."}
                              </p>
                              <div className="mt-auto flex flex-wrap items-center justify-between gap-1 pt-3">
                                <span className="text-base font-extrabold text-stone-900">
                                  ₹{Number(product.price).toFixed(2)}
                                </span>
                                <button
                                  onClick={() =>
                                    addToCart(product, stall.stall_name)
                                  }
                                  disabled={!product.is_available}
                                  className="rounded-lg border border-orange-600 bg-orange-50 px-2.5 py-1.5 text-xs font-bold text-orange-700 transition hover:bg-orange-600 hover:text-white disabled:cursor-not-allowed disabled:border-stone-200 disabled:bg-stone-100 disabled:text-stone-500"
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

      
      {cartCount > 0 && !toast && <div className="sticky bottom-0 z-30 border-t border-orange-100 bg-white/95 p-3 backdrop-blur"><button onClick={() => router.push("/cart")} className="mx-auto flex w-full max-w-xl items-center justify-between rounded-xl bg-orange-600 px-4 py-3 text-sm font-bold text-white"><span>{cartCount} {cartCount === 1 ? "item" : "items"} · ₹{cart.reduce((sum,item)=>sum+Number(item.product.price)*item.quantity,0).toFixed(2)}</span><span>View cart →</span></button></div>}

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
