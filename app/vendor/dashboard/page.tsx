
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type VendorStall = {
  id: string;
  stall_name: string;
};

export default function VendorDashboardPage() {
  const router = useRouter();
  const supabase = createClient();

  const [loading, setLoading] = useState(true);
  const [linking, setLinking] = useState(false);
  const [userEmail, setUserEmail] = useState("");
  const [stall, setStall] = useState<VendorStall | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    checkVendorAccount();
  }, []);

  async function checkVendorAccount() {
    setLoading(true);
    setError("");

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      router.replace("/vendor/login");
      return;
    }

    setUserEmail(user.email || "");

    // Check whether this account is already linked to a stall.
    const { data: linkedStall, error: stallError } = await supabase
      .from("vendor_registrations")
      .select("id, stall_name")
      .eq("vendor_user_id", user.id)
      .eq("status", "approved")
      .maybeSingle();

    if (stallError) {
      console.error(stallError);
      setError("Could not check your stall. Please refresh the page.");
    } else if (linkedStall) {
      setStall(linkedStall);
    }

    setLoading(false);
  }

  async function linkMyStall() {
    setLinking(true);
    setMessage("");
    setError("");

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        router.replace("/vendor/login");
        return;
      }

      const response = await fetch("/api/vendor/link", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.error || "Could not link your stall.");
        return;
      }

      setMessage(result.message || "Your stall was linked successfully.");

      await checkVendorAccount();
    } catch (err) {
      console.error(err);
      setError("Something went wrong. Please try again.");
    } finally {
      setLinking(false);
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    router.replace("/vendor/login");
    router.refresh();
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-50">
        <p className="text-gray-600">Loading vendor dashboard...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <div>
            <h1 className="text-xl font-bold text-gray-900">
              CampusKart Vendor
            </h1>
            <p className="text-sm text-gray-500">Vendor Dashboard</p>
          </div>

          <button
            onClick={handleLogout}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100"
          >
            Logout
          </button>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-6 py-10">
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-gray-900">
            Welcome to your dashboard!
          </h2>

          <p className="mt-2 text-gray-600">
            Manage your stall and prepare your customer orders.
          </p>

          <p className="mt-2 text-sm text-gray-500">
            Logged in as: {userEmail}
          </p>
        </div>

        {error && (
          <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {message && (
          <div className="mb-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
            {message}
          </div>
        )}

        {stall ? (
          <div className="rounded-2xl border border-green-200 bg-white p-8 shadow-sm">
            <p className="text-sm font-medium text-green-700">
              Your stall is connected
            </p>

            <h3 className="mt-3 text-2xl font-bold text-gray-900">
              {stall.stall_name}
            </h3>

            <p className="mt-3 text-gray-600">
              Your vendor account is successfully linked to this approved
              stall.
            </p>

            <div className="mt-6 rounded-lg bg-gray-50 p-4">
              <p className="font-medium text-gray-800">
                Stall connection active
              </p>
              <p className="mt-1 text-sm text-gray-500">
                Your order management section will appear here next.
              </p>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border bg-white p-8 shadow-sm">
            <h3 className="text-2xl font-bold text-gray-900">
              Connect Your Stall
            </h3>

            <p className="mt-3 text-gray-600">
              Connect your vendor account to your approved CampusKart stall.
              You must use the same email address that you provided in your
              stall application.
            </p>

            <button
              onClick={linkMyStall}
              disabled={linking}
              className="mt-6 rounded-lg bg-black px-6 py-3 font-semibold text-white hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {linking ? "Connecting..." : "Link My Stall"}
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
