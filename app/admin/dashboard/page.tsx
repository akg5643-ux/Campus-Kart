
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Vendor = {
  id: string;
  stall_name: string;
  category: string;
  description: string;
  location: string | null;
  owner_name: string;
  email: string;
  phone: string;
  department: string;
  division: string | null;
  group_number: string | null;
  group_name: string | null;
  status: "pending" | "approved" | "rejected";
  created_at: string;
};

type PaymentOrder = {
  id: string;
  order_number: number;
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;
  total_amount: number;
  payment_reference: string | null;
  payment_submitted_at: string | null;
  payment_status: string;
  created_at: string;
};

export default function AdminDashboard() {
  const router = useRouter();
  const supabase = createClient();

  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [payments, setPayments] = useState<PaymentOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function loadDashboard() {
    setLoading(true);
    setError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        router.replace("/admin/login");
        return;
      }

      const { data: admin, error: adminError } = await supabase
        .from("admin_users")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (adminError || !admin) {
        await supabase.auth.signOut();
        router.replace("/admin/login");
        return;
      }

      const [vendorResult, paymentResult] = await Promise.all([
        supabase
          .from("vendor_registrations")
          .select("*")
          .order("created_at", { ascending: false }),

        supabase
          .from("orders")
          .select(
            "id, order_number, customer_name, customer_phone, customer_email, total_amount, payment_reference, payment_submitted_at, payment_status, created_at"
          )
          .eq("payment_status", "verification_pending")
          .order("payment_submitted_at", { ascending: true }),
      ]);

      if (vendorResult.error) {
        throw vendorResult.error;
      }

      if (paymentResult.error) {
        throw paymentResult.error;
      }

      setVendors((vendorResult.data || []) as Vendor[]);
      setPayments((paymentResult.data || []) as PaymentOrder[]);
    } catch (err) {
      console.error("Dashboard loading error:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load administrator dashboard."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  async function updateVendorStatus(
    vendorId: string,
    status: "approved" | "rejected"
  ) {
    setUpdatingId(vendorId);
    setError("");
    setSuccess("");

    try {
      const { error: updateError } = await supabase
        .from("vendor_registrations")
        .update({ status })
        .eq("id", vendorId);

      if (updateError) {
        throw updateError;
      }

      setVendors((current) =>
        current.map((vendor) =>
          vendor.id === vendorId ? { ...vendor, status } : vendor
        )
      );

      setSuccess(`Vendor application ${status} successfully.`);
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update vendor application."
      );
    } finally {
      setUpdatingId(null);
    }
  }

  async function reviewPayment(
    order: PaymentOrder,
    decision: "verified" | "rejected"
  ) {
    let rejectionReason: string | null = null;

    if (decision === "rejected") {
      const reason = window.prompt(
        "Enter the reason for rejecting this payment:"
      );

      if (reason === null) return;

      rejectionReason = reason.trim();

      if (!rejectionReason) {
        setError("A rejection reason is required.");
        return;
      }
    }

    const confirmation =
      decision === "verified"
        ? `Have you checked the actual college account transaction for order #${order.order_number} and confirmed that ₹${Number(order.total_amount).toFixed(2)} was received?`
        : `Are you sure you want to reject payment for order #${order.order_number}?`;

    if (!window.confirm(confirmation)) {
      return;
    }

    setReviewingId(order.id);
    setError("");
    setSuccess("");

    try {
      const { data, error: reviewError } = await supabase.rpc(
        "admin_review_campuskart_payment",
        {
          p_order_id: order.id,
          p_decision: decision,
          p_rejection_reason: rejectionReason,
        }
      );

      if (reviewError) {
        throw reviewError;
      }

      if (!data || data.success !== true) {
        throw new Error("Payment review could not be completed.");
      }

      setPayments((current) =>
        current.filter((payment) => payment.id !== order.id)
      );

      setSuccess(
        decision === "verified"
          ? `Payment for order #${order.order_number} verified. The stall orders have been released to vendors.`
          : `Payment for order #${order.order_number} rejected.`
      );
    } catch (err) {
      console.error("Payment review error:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to review payment."
      );
    } finally {
      setReviewingId(null);
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    router.replace("/admin/login");
    router.refresh();
  }

  const pendingVendors = vendors.filter(
    (vendor) => vendor.status === "pending"
  ).length;

  const approvedVendors = vendors.filter(
    (vendor) => vendor.status === "approved"
  ).length;

  const rejectedVendors = vendors.filter(
    (vendor) => vendor.status === "rejected"
  ).length;

  const pendingPaymentTotal = payments.reduce(
    (total, payment) => total + Number(payment.total_amount),
    0
  );

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#faf9f6] text-gray-800">
        Loading administrator dashboard...
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#faf9f6] px-5 py-10 text-gray-900">
      <div className="mx-auto max-w-7xl">
        <header className="mb-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-semibold text-orange-600">
              CampusKart2026
            </p>

            <h1 className="mt-2 text-3xl font-black">
              Admin Dashboard
            </h1>

            <p className="mt-2 text-gray-600">
              Manage vendors and verify customer payments.
            </p>
          </div>

          <a href="/admin-products" className="rounded-xl bg-orange-600 px-5 py-3 font-semibold text-white">Manage Products</a>
          <button
            onClick={handleLogout}
            className="rounded-xl border border-gray-300 bg-white px-5 py-3 font-semibold hover:bg-gray-100"
          >
            Logout
          </button>
        </header>

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-6 rounded-xl border border-green-200 bg-green-50 p-4 text-green-800">
            {success}
          </div>
        )}

        {/* PAYMENT VERIFICATION */}
        <section className="mb-10 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm md:p-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-black">
                Payment Verification
              </h2>

              <p className="mt-2 text-sm text-gray-500">
                Check the actual college account transaction before verifying.
              </p>
            </div>

            <button
              onClick={loadDashboard}
              className="rounded-xl bg-blue-100 px-4 py-2 text-sm font-bold text-blue-800 hover:bg-blue-200"
            >
              Refresh Payments
            </button>
          </div>

          <div className="mb-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl bg-yellow-50 p-5">
              <p className="text-sm font-semibold text-yellow-800">
                Payments Awaiting Verification
              </p>
              <p className="mt-2 text-3xl font-black text-yellow-900">
                {payments.length}
              </p>
            </div>

            <div className="rounded-2xl bg-blue-50 p-5">
              <p className="text-sm font-semibold text-blue-800">
                Total Amount Awaiting Verification
              </p>
              <p className="mt-2 text-3xl font-black text-blue-900">
                ₹{pendingPaymentTotal.toFixed(2)}
              </p>
            </div>
          </div>

          {payments.length === 0 ? (
            <div className="rounded-xl bg-gray-50 p-8 text-center text-gray-500">
              No payments are currently awaiting verification.
            </div>
          ) : (
            <div className="space-y-5">
              {payments.map((payment) => (
                <article
                  key={payment.id}
                  className="rounded-2xl border border-gray-200 p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-xl font-black">
                        Order #{payment.order_number}
                      </h3>

                      <p className="mt-1 text-sm text-yellow-700">
                        Verification Pending
                      </p>
                    </div>

                    <p className="text-2xl font-black text-gray-900">
                      ₹{Number(payment.total_amount).toFixed(2)}
                    </p>
                  </div>

                  <div className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
                    <div>
                      <p className="text-gray-500">Customer name</p>
                      <p className="mt-1 font-semibold">
                        {payment.customer_name}
                      </p>
                    </div>

                    <div>
                      <p className="text-gray-500">Phone number</p>
                      <p className="mt-1 font-semibold">
                        {payment.customer_phone}
                      </p>
                    </div>

                    <div>
                      <p className="text-gray-500">Email</p>
                      <p className="mt-1 font-semibold">
                        {payment.customer_email || "Not provided"}
                      </p>
                    </div>

                    <div>
                      <p className="text-gray-500">UPI transaction reference</p>
                      <p className="mt-1 break-all font-bold text-blue-800">
                        {payment.payment_reference || "Not submitted"}
                      </p>
                    </div>

                    <div>
                      <p className="text-gray-500">Payment submitted</p>
                      <p className="mt-1 font-semibold">
                        {payment.payment_submitted_at
                          ? new Date(
                              payment.payment_submitted_at
                            ).toLocaleString()
                          : "Not available"}
                      </p>
                    </div>

                    <div>
                      <p className="text-gray-500">Order created</p>
                      <p className="mt-1 font-semibold">
                        {new Date(payment.created_at).toLocaleString()}
                      </p>
                    </div>
                  </div>

                  <div className="mt-6 rounded-xl bg-yellow-50 p-4 text-sm text-yellow-900">
                    <strong>Admin reminder:</strong> Verify that the
                    transaction reference, received amount, and actual
                    college account transaction match before approving.
                  </div>

                  <div className="mt-6 flex flex-wrap gap-3">
                    <button
                      disabled={reviewingId === payment.id}
                      onClick={() =>
                        reviewPayment(payment, "verified")
                      }
                      className="rounded-xl bg-green-600 px-6 py-3 font-bold text-white hover:bg-green-700 disabled:opacity-50"
                    >
                      {reviewingId === payment.id
                        ? "Processing..."
                        : "Verify Payment"}
                    </button>

                    <button
                      disabled={reviewingId === payment.id}
                      onClick={() =>
                        reviewPayment(payment, "rejected")
                      }
                      className="rounded-xl bg-red-600 px-6 py-3 font-bold text-white hover:bg-red-700 disabled:opacity-50"
                    >
                      Reject Payment
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* VENDOR STATISTICS */}
        <section className="mb-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold text-gray-500">
              Total Applications
            </p>
            <p className="mt-3 text-3xl font-black">
              {vendors.length}
            </p>
          </div>

          <div className="rounded-2xl border bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold text-yellow-700">
              Pending
            </p>
            <p className="mt-3 text-3xl font-black">
              {pendingVendors}
            </p>
          </div>

          <div className="rounded-2xl border bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold text-green-700">
              Approved
            </p>
            <p className="mt-3 text-3xl font-black">
              {approvedVendors}
            </p>
          </div>

          <div className="rounded-2xl border bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold text-red-700">
              Rejected
            </p>
            <p className="mt-3 text-3xl font-black">
              {rejectedVendors}
            </p>
          </div>
        </section>

        {/* VENDOR APPLICATIONS */}
        <section className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm md:p-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-black">
                Vendor Applications
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                Review and manage stall registrations.
              </p>
            </div>

            <button
              onClick={loadDashboard}
              className="rounded-xl bg-orange-100 px-4 py-2 text-sm font-bold text-orange-800 hover:bg-orange-200"
            >
              Refresh
            </button>
          </div>

          {vendors.length === 0 ? (
            <div className="rounded-xl bg-gray-50 p-8 text-center text-gray-500">
              No vendor applications found.
            </div>
          ) : (
            <div className="space-y-5">
              {vendors.map((vendor) => (
                <article
                  key={vendor.id}
                  className="rounded-2xl border border-gray-200 p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <h3 className="text-lg font-bold">
                        {vendor.stall_name}
                      </h3>

                      <p className="mt-1 text-sm text-orange-700">
                        {vendor.category}
                      </p>
                    </div>

                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold ${
                        vendor.status === "approved"
                          ? "bg-green-100 text-green-800"
                          : vendor.status === "rejected"
                          ? "bg-red-100 text-red-800"
                          : "bg-yellow-100 text-yellow-800"
                      }`}
                    >
                      {vendor.status.toUpperCase()}
                    </span>
                  </div>

                  <p className="mt-4 text-sm leading-6 text-gray-600">
                    {vendor.description}
                  </p>

                  <div className="mt-5 grid gap-3 text-sm text-gray-700 sm:grid-cols-2">
                    <p>
                      <strong>Owner:</strong> {vendor.owner_name}
                    </p>

                    <p>
                      <strong>Email:</strong> {vendor.email}
                    </p>

                    <p>
                      <strong>Phone:</strong> {vendor.phone}
                    </p>

                    <p>
                      <strong>Department:</strong> {vendor.department}
                    </p>

                    <p><strong>Division:</strong> {vendor.division || "Not assigned"}</p>
                    <p><strong>Group number:</strong> {vendor.group_number || "Not assigned"}</p>
                    <p><strong>Group name:</strong> {vendor.group_name || "Not assigned"}</p>
                    <p>
                      <strong>Location:</strong>{" "}
                      {vendor.location || "Not assigned"}
                    </p>

                    <p>
                      <strong>Submitted:</strong>{" "}
                      {new Date(vendor.created_at).toLocaleDateString()}
                    </p>
                  </div>

                  {vendor.status === "pending" && (
                    <div className="mt-6 flex flex-wrap gap-3">
                      <button
                        disabled={updatingId === vendor.id}
                        onClick={() =>
                          updateVendorStatus(vendor.id, "approved")
                        }
                        className="rounded-xl bg-green-600 px-5 py-3 text-sm font-bold text-white hover:bg-green-700 disabled:opacity-50"
                      >
                        {updatingId === vendor.id
                          ? "Updating..."
                          : "Approve"}
                      </button>

                      <button
                        disabled={updatingId === vendor.id}
                        onClick={() =>
                          updateVendorStatus(vendor.id, "rejected")
                        }
                        className="rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        {updatingId === vendor.id
                          ? "Updating..."
                          : "Reject"}
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        <footer className="mt-8 text-center text-sm text-gray-500">
          CampusKart2026 · Administrator Panel
        </footer>
      </div>
    </main>
  );
}
