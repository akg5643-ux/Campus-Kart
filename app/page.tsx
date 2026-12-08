
"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Stall = {
  id: string;
  stall_name: string;
  category: string;
  description: string;
  division: string | null;
  group_number: string | null;
  group_name: string | null;
};

const categories = [
  { name: "Food", emoji: "🍕" },
  { name: "Drinks", emoji: "🥤" },
  { name: "Games", emoji: "🎯" },
  { name: "Fashion", emoji: "👕" },
  { name: "Desserts", emoji: "🍰" },
  { name: "Others", emoji: "✨" },
];

export default function Home() {
  const [stalls, setStalls] = useState<Stall[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadStalls() {
      try {
        const supabase = createClient();

        const { data, error } = await supabase
          .from("vendor_registrations")
          .select(
            "id, stall_name, category, description, division, group_number, group_name"
          )
          .eq("status", "approved")
          .order("created_at", { ascending: false })
          .limit(6);

        if (error) throw error;

        if (active) {
          setStalls(data ?? []);
        }
      } catch (err) {
        console.error("Error loading stalls:", err);

        if (active) {
          setError(
            "Unable to load stalls. Please refresh and try again."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadStalls();

    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="min-h-screen bg-[#faf9f6] text-gray-900">

      {/* ================= NAVIGATION ================= */}

      <nav className="sticky top-0 z-50 border-b border-gray-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 py-4">

          <a
            href="/"
            className="text-2xl font-black tracking-tight text-orange-600"
          >
            CampusKart
            <span className="text-gray-900">2026</span>
          </a>

          <div className="flex flex-wrap items-center justify-end gap-3 text-sm font-semibold sm:gap-6">

            <a
              href="/admin/login"
              className="transition hover:text-orange-600"
            >
              Admin
            </a>

            <a
              href="/vendor/login"
              className="transition hover:text-orange-600"
            >
              Vendor
            </a>

            <a
              href="/stalls"
              className="rounded-full bg-orange-600 px-5 py-2.5 text-white transition hover:bg-orange-700"
            >
              Buy Now →
            </a>

          </div>
        </div>
      </nav>

      {/* ================= HERO SECTION ================= */}

      <section className="mx-auto max-w-7xl px-6 py-16 md:py-24">

        <div className="grid items-center gap-12 md:grid-cols-2">

          <div>

            <span className="inline-block rounded-full bg-orange-100 px-4 py-2 text-sm font-semibold text-orange-700">
              🎉 The Campus Fest Marketplace
            </span>

            <h1 className="mt-7 text-5xl font-black leading-tight tracking-tight md:text-6xl">

              Your Campus.
              <br />

              Your Stalls.
              <br />

              <span className="text-orange-600">
                Your Kart.
              </span>

            </h1>

            <p className="mt-6 max-w-lg text-lg leading-8 text-gray-600">
              Discover amazing food, exciting games and unique
              products from student-run stalls. Explore, order
              and enjoy your campus event — all in one place.
            </p>

            <div className="mt-9 flex flex-wrap gap-4">

              <a
                href="/stalls"
                className="rounded-full bg-orange-600 px-7 py-4 font-bold text-white shadow-lg shadow-orange-200 transition hover:bg-orange-700"
              >
                Explore Marketplace →
              </a>

              <a
                href="#how-it-works"
                className="rounded-full border border-gray-300 bg-white px-7 py-4 font-bold transition hover:bg-gray-100"
              >
                How it works
              </a>

            </div>

            <div className="mt-10 flex gap-8">

              <div>
                <p className="text-2xl font-black">20+</p>
                <p className="text-sm text-gray-500">
                  Expected Stalls
                </p>
              </div>

              <div>
                <p className="text-2xl font-black">100+</p>
                <p className="text-sm text-gray-500">
                  Products
                </p>
              </div>

              <div>
                <p className="text-2xl font-black">1</p>
                <p className="text-sm text-gray-500">
                  Marketplace
                </p>
              </div>

            </div>

          </div>

          {/* Hero Illustration */}

          <div className="relative flex min-h-[350px] items-center justify-center rounded-[2rem] bg-orange-100 p-8">

            <div className="absolute left-8 top-8 -rotate-6 rounded-2xl bg-white p-4 shadow-lg">
              <span className="text-4xl">🍔</span>
            </div>

            <div className="absolute right-8 top-12 rotate-6 rounded-2xl bg-white p-4 shadow-lg">
              <span className="text-4xl">🧋</span>
            </div>

            <div className="absolute bottom-10 left-10 rotate-6 rounded-2xl bg-white p-4 shadow-lg">
              <span className="text-4xl">🎮</span>
            </div>

            <div className="absolute bottom-10 right-10 -rotate-6 rounded-2xl bg-white p-4 shadow-lg">
              <span className="text-4xl">🍕</span>
            </div>

            <div className="text-center">

              <div className="text-8xl">🛍️</div>

              <h2 className="mt-5 text-3xl font-black">
                Discover. Order. Enjoy.
              </h2>

              <p className="mt-2 text-gray-600">
                Everything happening on campus.
              </p>

            </div>

          </div>

        </div>

      </section>

      {/* ================= CATEGORIES ================= */}

      <section
        id="categories"
        className="mx-auto max-w-7xl px-6 py-14"
      >

        <div className="mb-8">

          <p className="font-semibold text-orange-600">
            EXPLORE MORE
          </p>

          <h2 className="mt-2 text-3xl font-black">
            Browse Categories
          </h2>

          <p className="mt-2 text-gray-500">
            Find something you love.
          </p>

        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">

          {categories.map((category) => (

            <a
              key={category.name}
              href="/stalls"
              className="rounded-2xl border border-gray-200 bg-white p-5 text-center transition hover:-translate-y-1 hover:border-orange-300 hover:shadow-md"
            >

              <div className="text-4xl">
                {category.emoji}
              </div>

              <p className="mt-3 font-bold">
                {category.name}
              </p>

            </a>

          ))}

        </div>

      </section>

      {/* ================= REAL FEATURED STALLS ================= */}

      <section id="stalls" className="bg-white py-16">

        <div className="mx-auto max-w-7xl px-6">

          <div className="flex flex-wrap items-end justify-between gap-4">

            <div>

              <p className="font-semibold text-orange-600">
                STUDENT ENTREPRENEURS
              </p>

              <h2 className="mt-2 text-3xl font-black">
                Featured Stalls
              </h2>

              <p className="mt-2 text-gray-500">
                Discover what your fellow students are selling.
              </p>

            </div>

            <a
              href="/stalls"
              className="rounded-full bg-orange-50 px-5 py-3 text-sm font-bold text-orange-700 transition hover:bg-orange-100"
            >
              View All Approved Stalls →
            </a>

          </div>

          {/* Loading State */}

          {loading && (

            <div className="py-16 text-center">

              <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-orange-100 border-t-orange-600" />

              <p className="mt-4 text-gray-500">
                Loading stalls...
              </p>

            </div>

          )}

          {/* Error State */}

          {error && (

            <div className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-red-700">

              {error}

            </div>

          )}

          {/* Empty State */}

          {!loading && !error && stalls.length === 0 && (

            <div className="mt-8 rounded-3xl border border-dashed border-gray-300 bg-gray-50 p-12 text-center">

              <div className="text-5xl">🏪</div>

              <h3 className="mt-4 text-xl font-bold">
                Stalls Coming Soon!
              </h3>

              <p className="mt-2 text-gray-500">
                Approved student stalls will appear here.
              </p>

            </div>

          )}

          {/* Real Stall Cards */}

          {!loading && !error && stalls.length > 0 && (

            <div className="mt-9 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">

              {stalls.map((stall) => (

                <article
                  key={stall.id}
                  className="overflow-hidden rounded-3xl border border-gray-200 bg-white transition hover:-translate-y-1 hover:shadow-xl"
                >

                  <div className="relative flex h-52 items-center justify-center bg-orange-100">

                    <span className="text-8xl">

                      {categories.find(
                        (category) =>
                          category.name === stall.category
                      )?.emoji ?? "🏪"}

                    </span>

                    <span className="absolute left-4 top-4 rounded-full bg-white px-3 py-1 text-xs font-bold text-green-700">
                      Approved
                    </span>

                  </div>

                  <div className="p-6">

                    <p className="text-sm font-semibold text-orange-600">
                      {stall.category}
                    </p>

                    <h3 className="mt-2 text-xl font-black">
                      {stall.stall_name}
                    </h3>

                    {/* Division and Group Number */}

                    <div className="mt-3 flex flex-wrap gap-2">

                      <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-700">

                        Division: {stall.division || "N/A"}

                      </span>

                      <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-700">

                        Group: {stall.group_number || "N/A"}

                      </span>

                    </div>

                    {/* Group Name */}

                    {stall.group_name && (

                      <p className="mt-3 text-sm font-semibold text-gray-700">
                        {stall.group_name}
                      </p>

                    )}

                    <p className="mt-3 text-sm leading-6 text-gray-500">
                      {stall.description}
                    </p>

                    <a
                      href={`/stalls?stall=${encodeURIComponent(stall.id)}`}
                      className="mt-6 inline-block font-bold text-orange-600 transition hover:text-orange-800"
                    >
                      Explore Stall →
                    </a>

                  </div>

                </article>

              ))}

            </div>

          )}

        </div>

      </section>

      {/* ================= HOW IT WORKS ================= */}

      <section
        id="how-it-works"
        className="mx-auto max-w-7xl px-6 py-20"
      >

        <div className="text-center">

          <p className="font-semibold text-orange-600">
            SIMPLE & CONVENIENT
          </p>

          <h2 className="mt-2 text-3xl font-black">
            How CampusKart Works
          </h2>

          <p className="mt-3 text-gray-500">
            Three simple steps to enjoy your campus marketplace.
          </p>

        </div>

        <div className="mt-12 grid gap-8 md:grid-cols-3">

          {[
            {
              number: "01",
              emoji: "🔍",
              title: "Discover",
              desc: "Explore stalls and browse products before the event.",
            },
            {
              number: "02",
              emoji: "🛒",
              title: "Order",
              desc: "Choose your products and place an order conveniently.",
            },
            {
              number: "03",
              emoji: "🎉",
              title: "Collect & Enjoy",
              desc: "Visit the stall, verify your order and enjoy your purchase.",
            },
          ].map((step) => (

            <div
              key={step.number}
              className="rounded-3xl bg-white p-8 text-center shadow-sm"
            >

              <p className="text-sm font-bold text-orange-600">
                {step.number}
              </p>

              <div className="mt-4 text-5xl">
                {step.emoji}
              </div>

              <h3 className="mt-5 text-xl font-black">
                {step.title}
              </h3>

              <p className="mt-3 leading-7 text-gray-500">
                {step.desc}
              </p>

            </div>

          ))}

        </div>

      </section>

      {/* ================= FOOTER ================= */}

      <footer className="bg-gray-950 px-6 py-10 text-white">

        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-5 md:flex-row md:items-center">

          <div>

            <h2 className="text-2xl font-black">

              CampusKart

              <span className="text-orange-500">
                2026
              </span>

            </h2>

            <p className="mt-2 text-sm text-gray-400">
              One campus. Many stalls. Endless experiences.
            </p>

          </div>

          <p className="text-sm text-gray-400">

            © 2026 CampusKart2026. All rights reserved.

            <br />

            <p>
              Developed by{" "}
              <a
                href="https://www.linkedin.com/in/akashgupta5643"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold hover:text-blue-500 transition-colors"
              >
                Akash Gupta
              </a>
              {" "}and{" "}
              <a
                href="https://www.linkedin.com/in/rohit-talmale"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold hover:text-blue-500 transition-colors"
              >
                Rohit Talmale
              </a>
            </p>

          </p>

        </div>

      </footer>

    </main>
  );
}
