
"use client";
import Brand from "@/components/brand";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function AdminLoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function handleLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setLoading(true);
    setErrorMessage("");

    const supabase = createClient();

    try {
      // Sign in with Supabase
      const { error: loginError } =
        await supabase.auth.signInWithPassword({
          email,
          password,
        });

      if (loginError) {
        throw new Error("Invalid email or password.");
      }

      // Verify administrator permissions
      const { data: admin, error: adminError } = await supabase
        .from("admin_users")
        .select("user_id")
        .maybeSingle();

      if (adminError) {
        await supabase.auth.signOut();
        throw new Error(
          "Could not verify administrator permissions. Please try again."
        );
      }

      if (!admin) {
        await supabase.auth.signOut();
        throw new Error(
          "Access denied. This account is not an administrator."
        );
      }

      // Administrator verified
      router.push("/admin/dashboard");
      router.refresh();

    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#faf9f6] px-5 py-12 text-gray-900">
      <div className="mb-8"><Brand /></div>

      <div className="w-full max-w-md">

        <a
          href="/"
          className="font-bold text-orange-600 hover:text-orange-800"
        >
          ← Back to CampusKart2026
        </a>

        <div className="mt-8 rounded-3xl border border-gray-100 bg-white p-8 shadow-sm md:p-10">

          <div className="text-center">

            <span className="inline-block rounded-full bg-orange-100 px-4 py-2 text-sm font-semibold text-orange-800">
              Administrator Access
            </span>

            <h1 className="mt-5 text-3xl font-black">
              Admin Login
            </h1>

            <p className="mt-3 text-sm leading-6 text-gray-600">
              Sign in to manage CampusKart2026 vendor registrations.
            </p>

          </div>

          <form onSubmit={handleLogin} className="mt-8 space-y-5">

            <div>
              <label className="mb-2 block text-sm font-semibold">
                Email Address
              </label>

              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your admin email"
                className="w-full rounded-xl border border-gray-300 bg-white p-3 text-gray-900 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold">
                Password
              </label>

              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-xl border border-gray-300 bg-white p-3 text-gray-900 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
              />
            </div>

            {errorMessage && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                {errorMessage}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-orange-600 px-6 py-4 font-bold text-white shadow-md transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Verifying..." : "Login to Admin Dashboard →"}
            </button>

          </form>

          <p className="mt-6 text-center text-xs text-gray-500">
            CampusKart2026 · Restricted Administrator Access
          </p>

        </div>
      </div>
    </main>
  );
}
