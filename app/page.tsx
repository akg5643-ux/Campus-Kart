"use client";

import SiteNav from "@/components/site-nav";
import { siteInfo } from "@/lib/site-info";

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
            "id, stall_name, category, description, division, group_number, group_name",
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
          setError("Unable to load stalls. Please refresh and try again.");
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

      <SiteNav />

      <section className="urban-hero"><div className="urban-hero-copy"><span className="urban-kicker">THE CAMPUS FEST MARKETPLACE / 2026</span><h1>Big ideas.<br/>Local bites.<br/><em>Campus life.</em></h1><p>A celebration of student entrepreneurship, food, games and creativity. Meet the makers behind your favourite campus stalls.</p><div className="urban-hero-actions"><a href="/stalls" className="urban-buy">Shop the fest ↗</a></div></div><div className="urban-poster" aria-label="CampusKart festival graphic"><span className="urban-poster-top">THE STUDENT MARKET / 01</span><div className="urban-poster-orbit"/><div className="urban-poster-word">GOOD<br/>THINGS<br/><i>GROW.</i></div><span className="urban-poster-bottom">FOOD • FASHION • FUN</span><span className="urban-poster-star" aria-hidden="true">✳</span></div></section>
      <section id="event-info" className="urban-event"><div><span className="urban-kicker">THE EVENT</span><h2>One campus.<br/>Many creators.</h2></div><div><p>CampusKart brings student-run stalls together for a college event. Browse the marketplace, place your order and collect it from the participating stall.</p><p className="mt-3 text-sm">{siteInfo.eventDate} · {siteInfo.address}</p></div></section>
      {/* ================= REAL FEATURED STALLS ================= */}

      <section id="stalls" className="bg-white py-16">
        <div className="mx-auto max-w-7xl px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-semibold text-orange-600">
                STUDENT ENTREPRENEURS
              </p>

              <h2 className="mt-2 text-3xl font-black">Featured Stalls</h2>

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

              <p className="mt-4 text-gray-500">Loading stalls...</p>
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

              <h3 className="mt-4 text-xl font-bold">Stalls Coming Soon!</h3>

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
                        (category) => category.name === stall.category,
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

      <section id="how-it-works" className="mx-auto max-w-7xl px-6 py-20">
        <div className="text-center">
          <p className="font-semibold text-orange-600">SIMPLE & CONVENIENT</p>

          <h2 className="mt-2 text-3xl font-black">How CampusKart Works</h2>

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
              <p className="text-sm font-bold text-orange-600">{step.number}</p>

              <div className="mt-4 text-5xl">{step.emoji}</div>

              <h3 className="mt-5 text-xl font-black">{step.title}</h3>

              <p className="mt-3 leading-7 text-gray-500">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ================= FOOTER ================= */}

      {/* ================= FOOTER ================= */}

      
    </main>
  );
}
