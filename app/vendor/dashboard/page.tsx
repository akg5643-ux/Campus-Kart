"use client";

import Brand from "@/components/brand";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type VendorStall = {
  id: string;
  stall_name: string;
};

type OrderItem = {
  id: string;
  product_name: string;
  unit_price: number;
  quantity: number;
  subtotal: number;
};

type ParentOrder = {
  id: string;
  order_number: number;
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;
  payment_status: string;
  created_at: string;
};

type VendorOrder = {
  id: string;
  stall_order_number: number;
  subtotal: number;
  order_status: string;
  created_at: string;
  orders: ParentOrder | ParentOrder[] | null;
  order_items: OrderItem[] | null;
};

export default function VendorDashboardPage() {
  const router = useRouter();
  const supabase = createClient();

  const [loading, setLoading] = useState(true);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [linking, setLinking] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  const [userEmail, setUserEmail] = useState("");
  const [stall, setStall] = useState<VendorStall | null>(null);
  const [orders, setOrders] = useState<VendorOrder[]>([]);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [orderError, setOrderError] = useState("");

  useEffect(() => {
    checkVendorAccount();
  }, []);
  useEffect(() => {
    if (!stall?.id) return;

    const stallId = stall.id;
    let running = false;

    const interval = window.setInterval(async () => {
      if (
        running ||
        document.visibilityState !== "visible" ||
        updatingOrderId !== null
      ) {
        return;
      }

      running = true;

      try {
        await fetchVendorOrders(stallId, true);
      } finally {
        running = false;
      }
    }, 5000);

    return () => window.clearInterval(interval);

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stall?.id, updatingOrderId]);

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

    const { data: linkedStall, error: stallError } = await supabase
      .from("vendor_registrations")
      .select("id, stall_name")
      .eq("vendor_user_id", user.id)
      .eq("status", "approved")
      .maybeSingle();

    if (stallError) {
      console.error(stallError);
      setError("Could not check your stall. Please refresh the page.");
      setStall(null);
      setOrders([]);
    } else if (linkedStall) {
      setStall(linkedStall);
      await fetchVendorOrders(linkedStall.id);
    } else {
      setStall(null);
      setOrders([]);
    }

    setLoading(false);
  }

  async function fetchVendorOrders(stallId: string, silent = false) {
    if (!silent) {
      setLoadingOrders(true);
      setOrderError("");
    }

    const { data, error: fetchError } = await supabase
      .from("stall_orders")
      .select(
        `
        id,
        stall_order_number,
        subtotal,
        order_status,
        created_at,
        orders!inner (
          id,
          order_number,
          customer_name,
          customer_phone,
          customer_email,
          payment_status,
          created_at
        ),
        order_items (
          id,
          product_name,
          unit_price,
          quantity,
          subtotal
        )
      `,
      )
      .eq("stall_id", stallId)
      .eq("orders.payment_status", "verified")
      .order("created_at", { ascending: false });

    if (fetchError) {
      if (silent) {
        return;
      }
      console.error("Vendor orders error:", fetchError);
      setOrderError(
        "Could not load your orders. Please refresh and try again.",
      );
      setOrders([]);
    } else {
      setOrders((data || []) as unknown as VendorOrder[]);
    }

    if (!silent) {
      setLoadingOrders(false);
    }
  }

  async function refreshOrders() {
    if (!stall) return;
    await fetchVendorOrders(stall.id);
  }

  async function updateOrderStatus(stallOrderId: string, newStatus: string) {
    const actionLabels: Record<string, string> = {
      preparing: "start preparing this order",
      ready_for_pickup: "mark this order ready for pickup",
      collected: "confirm that the customer has collected this order",
    };

    const action = actionLabels[newStatus];
    if (!action) return;

    const confirmed = window.confirm(
      newStatus === "collected"
        ? "Before confirming: Have you checked the customer's order number, stall order number and handed over all items?"
        : `Are you sure you want to ${action}?`,
    );

    if (!confirmed) return;

    setUpdatingOrderId(stallOrderId);
    setOrderError("");
    setMessage("");

    try {
      const { error: updateError } = await supabase.rpc(
        "vendor_update_order_status",
        {
          p_stall_order_id: stallOrderId,
          p_new_status: newStatus,
        },
      );

      if (updateError) {
        console.error("Order status update error:", updateError);
        setOrderError(
          updateError.message || "Could not update the order status.",
        );
        return;
      }

      setMessage("Order status updated successfully.");
      await refreshOrders();
    } catch (err) {
      console.error(err);
      setOrderError("Something went wrong. Please try again.");
    } finally {
      setUpdatingOrderId(null);
    }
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

  function formatPrice(amount: number) {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(amount);
  }

  function formatDate(date: string) {
    return new Date(date).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  }

  function getStatusLabel(status: string) {
    switch (status) {
      case "payment_pending":
        return "Payment Pending";
      case "confirmed":
        return "Confirmed";
      case "preparing":
        return "Preparing";
      case "ready_for_pickup":
        return "Ready for Pickup";
      case "collected":
        return "Collected";
      case "cancelled":
        return "Cancelled";
      default:
        return status;
    }
  }

  function getStatusStyle(status: string) {
    switch (status) {
      case "confirmed":
        return "bg-blue-100 text-blue-800";
      case "preparing":
        return "bg-amber-100 text-amber-800";
      case "ready_for_pickup":
        return "bg-green-100 text-green-800";
      case "collected":
        return "bg-gray-200 text-gray-700";
      default:
        return "bg-gray-100 text-gray-700";
    }
  }

  function getNextAction(status: string) {
    switch (status) {
      case "confirmed":
        return {
          label: "Start Preparing",
          nextStatus: "preparing",
        };
      case "preparing":
        return {
          label: "Mark Ready for Pickup",
          nextStatus: "ready_for_pickup",
        };
      case "ready_for_pickup":
        return {
          label: "Confirm Customer Pickup",
          nextStatus: "collected",
        };
      default:
        return null;
    }
  }

  const activeOrders = orders.filter(
    (order) => order.order_status !== "collected",
  );

  const readyOrders = orders.filter(
    (order) => order.order_status === "ready_for_pickup",
  );

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-50 p-6">
        <p className="text-gray-600">Loading vendor dashboard...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 text-gray-900">
      <header className="sticky top-0 z-30 border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div>
            <Brand />
            <p className="text-xs text-gray-500">Vendor Dashboard</p>
          </div>

          <button
            onClick={handleLogout}
            className="min-h-11 rounded-xl border border-gray-300 px-4 text-sm font-semibold hover:bg-gray-100"
          >
            Logout
          </button>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
        <div className="mb-7">
          <p className="text-sm font-semibold text-orange-600">
            VENDOR CONTROL CENTER
          </p>

          <h2 className="mt-2 text-2xl font-black sm:text-3xl">
            Welcome to your dashboard!
          </h2>

          <p className="mt-2 text-sm text-gray-600 sm:text-base">
            Manage orders, prepare products and handle customer pickups.
          </p>

          <p className="mt-2 break-all text-xs text-gray-500">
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
          <>
            <div className="mb-6 rounded-2xl border border-green-200 bg-white p-5 shadow-sm sm:p-7">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-green-100 text-xl">
                  ✓
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-green-700">
                    Connected and approved
                  </p>
                  <h3 className="text-xl font-black sm:text-2xl">
                    {stall.stall_name}
                  </h3>
                </div>
              </div>
            </div>

            {/* Vendor Product Management */}

            <div className="mb-6 rounded-2xl border border-orange-200 bg-white p-5 shadow-sm sm:p-7">
              <p className="text-xs font-bold uppercase tracking-wide text-orange-600">
                PRODUCT MANAGEMENT
              </p>

              <h3 className="mt-2 text-xl font-black">Manage Your Products</h3>

              <p className="mt-2 text-sm text-gray-500">
                Add new products, update prices, upload images and manage
                product availability without additional admin approval.
              </p>

              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  onClick={() => router.push("/vendor/products")}
                  className="rounded-xl bg-orange-600 px-6 py-3 text-sm font-bold text-white hover:bg-orange-700"
                >
                  + Add Product
                </button>

                <button
                  onClick={() => router.push("/vendor/products")}
                  className="rounded-xl border border-gray-300 bg-white px-6 py-3 text-sm font-bold hover:bg-gray-100"
                >
                  Manage My Products
                </button>
              </div>
            </div>

            <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border bg-white p-4 shadow-sm">
                <p className="text-xs font-medium text-gray-500">
                  Total Orders
                </p>
                <p className="mt-2 text-3xl font-black">{orders.length}</p>
              </div>

              <div className="rounded-2xl border bg-white p-4 shadow-sm">
                <p className="text-xs font-medium text-gray-500">
                  Active Orders
                </p>
                <p className="mt-2 text-3xl font-black text-orange-600">
                  {activeOrders.length}
                </p>
              </div>

              <div className="col-span-2 rounded-2xl border bg-white p-4 shadow-sm sm:col-span-1">
                <p className="text-xs font-medium text-gray-500">
                  Ready for Pickup
                </p>
                <p className="mt-2 text-3xl font-black text-green-700">
                  {readyOrders.length}
                </p>
              </div>
            </div>

            <div className="mb-5 rounded-2xl border border-orange-200 bg-orange-50 p-4 sm:p-5">
              <h3 className="font-bold text-orange-900">
                Customer pickup verification
              </h3>

              <ol className="mt-3 space-y-2 text-sm leading-6 text-orange-900">
                <li>
                  1. Ask the customer to show their CampusKart order pass.
                </li>
                <li>
                  2. Match the customer order number and your stall order
                  number.
                </li>
                <li>
                  3. Confirm the order is payment verified and ready for pickup.
                </li>
                <li>4. Hand over the items, then confirm customer pickup.</li>
              </ol>

              <p className="mt-3 text-xs font-semibold text-orange-800">
                Never ask customers for their private tracking token.
              </p>
            </div>

            <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-2xl font-black">Your Orders</h3>
                <p className="mt-1 text-sm text-gray-500">
                  Only orders with verified payments are displayed.
                </p>
              </div>

              <button
                onClick={refreshOrders}
                disabled={loadingOrders || updatingOrderId !== null}
                className="min-h-12 w-full rounded-xl border border-gray-300 bg-white px-5 text-sm font-bold hover:bg-gray-100 disabled:opacity-50 sm:w-auto"
              >
                {loadingOrders ? "Refreshing..." : "↻ Refresh Orders"}
              </button>
            </div>

            {orderError && (
              <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                {orderError}
              </div>
            )}

            {loadingOrders ? (
              <div className="rounded-2xl border bg-white p-8 text-center text-gray-500">
                Loading your orders...
              </div>
            ) : orders.length === 0 ? (
              <div className="rounded-2xl border bg-white p-8 text-center shadow-sm sm:p-10">
                <div className="text-4xl">🛍️</div>
                <h4 className="mt-3 text-lg font-bold">
                  No verified orders yet
                </h4>
                <p className="mt-2 text-sm text-gray-500">
                  New orders will appear here after successful automatic payment
                  verification.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                {orders.map((order) => {
                  const parentOrder = Array.isArray(order.orders)
                    ? order.orders[0]
                    : order.orders;

                  if (!parentOrder) return null;

                  const nextAction = getNextAction(order.order_status);

                  return (
                    <article
                      key={order.id}
                      className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm"
                    >
                      <div className="border-b bg-gray-50 p-4 sm:flex sm:items-center sm:justify-between sm:gap-4 sm:p-5">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                            Customer Order
                          </p>

                          <h4 className="mt-1 text-2xl font-black">
                            #{parentOrder.order_number}
                          </h4>

                          <p className="mt-1 text-sm font-semibold text-orange-700">
                            Your Stall Order #{order.stall_order_number}
                          </p>
                        </div>

                        <div className="mt-3 sm:mt-0 sm:text-right">
                          <span
                            className={`inline-block rounded-full px-3 py-1.5 text-xs font-bold ${getStatusStyle(
                              order.order_status,
                            )}`}
                          >
                            {getStatusLabel(order.order_status)}
                          </span>

                          <p className="mt-2 text-xs text-gray-500">
                            {formatDate(order.created_at)}
                          </p>
                        </div>
                      </div>

                      <div className="grid gap-5 p-4 sm:grid-cols-2 sm:p-5">
                        <div>
                          <h5 className="mb-3 font-bold">Customer Details</h5>

                          <p className="text-sm text-gray-700">
                            <span className="font-semibold">Name:</span>{" "}
                            {parentOrder.customer_name}
                          </p>

                          <p className="mt-2 break-all text-sm text-gray-700">
                            <span className="font-semibold">Phone:</span>{" "}
                            {parentOrder.customer_phone}
                          </p>

                          {parentOrder.customer_email && (
                            <p className="mt-2 break-all text-sm text-gray-700">
                              <span className="font-semibold">Email:</span>{" "}
                              {parentOrder.customer_email}
                            </p>
                          )}
                        </div>

                        <div>
                          <h5 className="mb-3 font-bold">Payment Summary</h5>

                          <p className="inline-flex items-center gap-2 rounded-lg bg-green-50 px-3 py-2 text-sm font-bold text-green-800">
                            <span>✓</span> Payment Verified
                          </p>

                          <p className="mt-3 text-xl font-black">
                            {formatPrice(Number(order.subtotal))}
                          </p>

                          <p className="text-xs text-gray-500">
                            Your stall subtotal
                          </p>
                        </div>
                      </div>

                      <div className="border-t p-4 sm:p-5">
                        <h5 className="mb-3 font-bold">Products Ordered</h5>

                        {order.order_items && order.order_items.length > 0 ? (
                          <div className="space-y-3">
                            {order.order_items.map((item) => (
                              <div
                                key={item.id}
                                className="flex items-center justify-between gap-3 rounded-xl bg-gray-50 p-3 sm:p-4"
                              >
                                <div className="min-w-0">
                                  <p className="break-words text-sm font-bold">
                                    {item.product_name}
                                  </p>
                                  <p className="mt-1 text-xs text-gray-500">
                                    {formatPrice(Number(item.unit_price))} ×{" "}
                                    {item.quantity}
                                  </p>
                                </div>

                                <p className="shrink-0 text-sm font-bold">
                                  {formatPrice(Number(item.subtotal))}
                                </p>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-sm text-gray-500">
                            No product details available.
                          </p>
                        )}
                      </div>

                      <div className="border-t bg-gray-50 p-4 sm:p-5">
                        {order.order_status === "ready_for_pickup" && (
                          <div className="mb-4 rounded-xl border border-green-200 bg-green-50 p-4">
                            <p className="font-bold text-green-800">
                              ✓ Ready for customer pickup
                            </p>
                            <p className="mt-1 text-sm text-green-700">
                              Verify both order numbers with the customer before
                              handing over the items.
                            </p>
                          </div>
                        )}

                        {nextAction ? (
                          <button
                            onClick={() =>
                              updateOrderStatus(order.id, nextAction.nextStatus)
                            }
                            disabled={updatingOrderId !== null}
                            className={`min-h-12 w-full rounded-xl px-5 py-3 text-sm font-bold text-white transition disabled:cursor-not-allowed disabled:opacity-50 ${
                              order.order_status === "ready_for_pickup"
                                ? "bg-green-700 hover:bg-green-800"
                                : "bg-gray-900 hover:bg-gray-800"
                            }`}
                          >
                            {updatingOrderId === order.id
                              ? "Updating Order..."
                              : nextAction.label}
                          </button>
                        ) : order.order_status === "collected" ? (
                          <div className="rounded-xl bg-green-50 p-4 text-center">
                            <p className="font-bold text-green-800">
                              ✓ Order Collected
                            </p>
                            <p className="mt-1 text-xs text-green-700">
                              Customer pickup has been completed.
                            </p>
                          </div>
                        ) : (
                          <p className="text-sm text-gray-500">
                            No further vendor action is available for this
                            order.
                          </p>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <div className="rounded-2xl border bg-white p-6 shadow-sm sm:p-8">
            <h3 className="text-2xl font-black">Connect Your Stall</h3>

            <p className="mt-3 text-sm leading-6 text-gray-600">
              Connect your vendor account to your approved CampusKart stall. You
              must use the same email address that you provided in your stall
              application.
            </p>
            <button
              onClick={() => router.push("/vendor/register-stall")}
              className="mt-6 mr-3 inline-block rounded-xl bg-orange-600 px-6 py-3 font-bold text-white hover:bg-orange-700"
            >
              + Register a New Stall
            </button>
            <button
              onClick={linkMyStall}
              disabled={linking}
              className="mt-6 min-h-12 w-full rounded-xl bg-gray-900 px-6 py-3 font-bold text-white hover:bg-gray-800 disabled:opacity-50 sm:w-auto"
            >
              {linking ? "Connecting..." : "Link My Stall"}
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
