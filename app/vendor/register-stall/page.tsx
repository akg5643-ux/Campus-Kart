"use client";
import Brand from "@/components/brand";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [checking, setChecking] = useState(true);
  useEffect(() => {
    async function check() {
      try {
        const { data, error } = await createClient().auth.getUser();
        if (error || !data.user?.email) {
          router.replace("/vendor/login");
          return;
        }
        setEmail(data.user.email);
      } catch {
        setErrorMessage("Unable to verify your session. Please log in again.");
      } finally {
        setChecking(false);
      }
    }
    void check();
  }, [router]);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const inputClass =
    "w-full rounded-xl border border-gray-300 bg-white p-3 text-gray-900 placeholder:text-gray-400 outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100";

  const labelClass = "mb-2 mt-5 block text-sm font-semibold text-gray-800";

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setLoading(true);
    setErrorMessage("");

    const form = e.currentTarget;
    const formData = new FormData(form);

    const registration = {
      stall_name: String(formData.get("stallName") || "").trim(),
      category: String(formData.get("category") || ""),
      description: String(formData.get("description") || "").trim(),
      location: String(formData.get("location") || "").trim() || null,
      owner_name: String(formData.get("ownerName") || "").trim(),
      email: email.trim().toLowerCase(),
      division: String(formData.get("division") || "").trim(),
      group_number: String(formData.get("groupNumber") || "").trim(),
      group_name: String(formData.get("groupName") || "").trim(),
      phone: String(formData.get("phone") || "").trim(),
      department: String(formData.get("department") || "").trim(),
    };

    try {
      const supabase = createClient();

      const { data, error: authError } = await supabase.auth.getUser();
      if (
        authError ||
        !data.user?.email ||
        data.user.email.toLowerCase() !== registration.email
      )
        throw new Error("Please log in again.");
      if (
        !registration.division ||
        !registration.group_number ||
        !registration.group_name
      )
        throw new Error("Enter all group details.");
      const { error } = await supabase.from("vendor_registrations").insert({
        ...registration,
        vendor_user_id: data.user.id,
        status: "pending",
      });

      if (error) {
        throw error;
      }

      setSubmitted(true);
      form.reset();
    } catch (error) {
      console.error("Registration error:", error);

      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  if (checking || !email)
    return (
      <main className="p-8 text-gray-900">
        {errorMessage || "Checking vendor session…"}{" "}
        <a href="/vendor/login" className="underline">
          Vendor login
        </a>
      </main>
    );

  return (
    <main className="min-h-screen bg-[#faf9f6] px-5 py-12 text-gray-900">
      <div className="mb-5">
        <Brand />
      </div>
      <div className="mx-auto max-w-3xl">
        {/* Back Button */}
        <a
          href="/vendor/dashboard"
          className="font-bold text-orange-600 hover:text-orange-800"
        >
          ← Back to Vendor Dashboard
        </a>

        {/* Registration Card */}
        <div className="mt-8 rounded-3xl border border-gray-100 bg-white p-7 shadow-sm md:p-10">
          {/* Page Heading */}
          <div className="mb-8">
            <span className="inline-block rounded-full bg-orange-100 px-4 py-2 text-sm font-semibold text-orange-800">
              Vendor Registration
            </span>

            <h1 className="mt-5 text-3xl font-black text-gray-900 md:text-4xl">
              Register Your Stall
            </h1>

            <p className="mt-3 leading-7 text-gray-600">
              Join CampusKart2026 and showcase your products to the entire
              college community.
            </p>
          </div>

          {/* Success Message */}
          {submitted ? (
            <div className="rounded-2xl border border-green-200 bg-green-50 p-6">
              <h2 className="text-xl font-bold text-green-800">
                Registration submitted successfully!
              </h2>

              <p className="mt-3 text-sm leading-6 text-green-800">
                Your stall registration has been saved in our database. It is
                now awaiting approval by the event administrator.
              </p>

              <a
                href="/vendor/dashboard"
                className="mt-6 inline-block rounded-xl bg-green-700 px-5 py-3 font-semibold text-white"
              >
                Return to Dashboard
              </a>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-8">
              {/* SECTION 1: STALL DETAILS */}
              <section>
                <h2 className="mb-5 text-xl font-bold text-gray-900">
                  1. Stall Details
                </h2>

                <label className="block text-sm font-semibold text-gray-800">
                  Stall Name *
                </label>

                <input
                  required
                  name="stallName"
                  type="text"
                  placeholder="Example: The Burger Lab"
                  className={inputClass}
                />

                <label className={labelClass}>Stall Category *</label>

                <select
                  required
                  name="category"
                  defaultValue=""
                  className={inputClass}
                >
                  <option value="" disabled>
                    Select category
                  </option>
                  <option value="Food">Food</option>
                  <option value="Drinks">Drinks</option>
                  <option value="Games">Games</option>
                  <option value="Fashion">Fashion</option>
                  <option value="Desserts">Desserts</option>
                  <option value="Others">Others</option>
                </select>

                <label className={labelClass}>Stall Description *</label>

                <textarea
                  required
                  name="description"
                  rows={4}
                  placeholder="Tell us what your stall will offer..."
                  className={inputClass}
                />

                <label className={labelClass}>
                  Stall Location (if assigned)
                </label>

                <input
                  name="location"
                  type="text"
                  placeholder="Example: Block A, Ground Floor"
                  className={inputClass}
                />
              </section>

              <hr className="border-gray-200" />

              {/* SECTION 2: OWNER DETAILS */}
              <section>
                <h2 className="mb-5 text-xl font-bold text-gray-900">
                  2. Owner Information
                </h2>

                <label className="block text-sm font-semibold text-gray-800">
                  Student / Group Leader Name *
                </label>

                <input
                  required
                  name="ownerName"
                  type="text"
                  placeholder="Enter group leader name"
                  className={inputClass}
                />

                <label className={labelClass} htmlFor="division">
                  Division *
                </label>
                <input
                  id="division"
                  required
                  name="division"
                  maxLength={30}
                  placeholder="Example: B"
                  className={inputClass}
                />
                <label className={labelClass} htmlFor="groupNumber">
                  Group Number *
                </label>
                <input
                  id="groupNumber"
                  required
                  name="groupNumber"
                  maxLength={20}
                  placeholder="Example: 07"
                  className={inputClass}
                />
                <label className={labelClass} htmlFor="groupName">
                  Group Name *
                </label>
                <input
                  id="groupName"
                  required
                  name="groupName"
                  maxLength={100}
                  placeholder="Enter group name"
                  className={inputClass}
                />
                <label className={labelClass}>Email Address *</label>

                <input
                  required
                  name="email"
                  type="email"
                  value={email}
                  readOnly
                  className={inputClass}
                />

                <label className={labelClass}>Mobile Number *</label>

                <input
                  required
                  name="phone"
                  type="tel"
                  pattern="[0-9]{10}"
                  maxLength={10}
                  placeholder="Enter 10-digit mobile number"
                  className={inputClass}
                />

                <label className={labelClass}>College / Department *</label>

                <input
                  required
                  name="department"
                  type="text"
                  placeholder="Enter your department"
                  className={inputClass}
                />
              </section>

              <hr className="border-gray-200" />

              {/* REGISTRATION INFORMATION */}
              <div className="rounded-xl border border-orange-100 bg-orange-50 p-5">
                <h3 className="font-bold text-orange-900">
                  Important Information
                </h3>

                <p className="mt-2 text-sm leading-6 text-orange-800">
                  All stall registrations are subject to approval by the event
                  administrator. Approved vendors will be able to list their
                  products on CampusKart2026.
                </p>
              </div>

              {/* ERROR MESSAGE */}
              {errorMessage && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                  Registration failed: {errorMessage}
                </div>
              )}

              {/* SUBMIT BUTTON */}
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-orange-600 px-6 py-4 font-bold text-white shadow-md transition hover:bg-orange-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading
                  ? "Submitting Registration..."
                  : "Submit Registration →"}
              </button>

              <p className="text-center text-xs text-gray-500">
                * Required fields
              </p>
            </form>
          )}
        </div>

        {/* FOOTER */}
        <p className="mt-6 text-center text-sm text-gray-500">
          CampusKart2026 · Student Event Marketplace
        </p>
      </div>
    </main>
  );
}
