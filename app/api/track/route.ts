
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const orderNumber = Number(body.order_number);
    const trackingToken = String(body.tracking_token || "").trim();

    if (
      !Number.isSafeInteger(orderNumber) ||
      orderNumber <= 0 ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        trackingToken
      )
    ) {
      return NextResponse.json(
        { error: "Please provide a valid order number and tracking token." },
        { status: 400 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      throw new Error("Server database configuration is missing.");
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    // Step 1: Find the parent order using BOTH credentials.
    const { data: order, error: orderError } = await supabase
      .from("orders")
      .select(
        "id, order_number, customer_name, total_amount, payment_status, order_status, created_at"
      )
      .eq("order_number", orderNumber)
      .eq("tracking_token", trackingToken)
      .maybeSingle();

    if (orderError) {
      console.error("Order tracking lookup failed:", orderError);

      return NextResponse.json(
        { error: "Unable to retrieve order details." },
        { status: 500 }
      );
    }

    if (!order) {
      return NextResponse.json(
        {
          error:
            "Order not found. Check your order number and tracking token.",
        },
        { status: 404 }
      );
    }

    // Step 2: Retrieve this order's individual stall orders.
    const { data: stallOrders, error: stallError } = await supabase
      .from("stall_orders")
      .select(
        "id, stall_id, stall_order_number, subtotal, order_status, created_at"
      )
      .eq("order_id", order.id)
      .order("created_at", { ascending: true });

    if (stallError) {
      console.error("Stall tracking lookup failed:", stallError);

      return NextResponse.json(
        {
          error: "Unable to retrieve stall order details.",
          ...(process.env.NODE_ENV === "development"
            ? { details: stallError.message, code: stallError.code }
            : {}),
        },
        { status: 500 }
      );
    }

    // Step 3: Retrieve stall names separately.
    const stallIds = [
      ...new Set(
        (stallOrders || [])
          .map((stall) => stall.stall_id)
          .filter(Boolean)
      ),
    ];

    let stallNameMap: Record<string, string> = {};

    if (stallIds.length > 0) {
      const { data: stalls, error: namesError } = await supabase
        .from("vendor_registrations")
        .select("id, stall_name")
        .in("id", stallIds);

      if (namesError) {
        console.error("Stall names lookup failed:", namesError);

        return NextResponse.json(
          {
            error: "Unable to retrieve stall names.",
            ...(process.env.NODE_ENV === "development"
              ? { details: namesError.message, code: namesError.code }
              : {}),
          },
          { status: 500 }
        );
      }

      stallNameMap = Object.fromEntries(
        (stalls || []).map((stall) => [
          stall.id,
          stall.stall_name || "CampusKart Stall",
        ])
      );
    }

    // Step 4: Return safe order details to the customer.
    return NextResponse.json({
      success: true,
      order: {
        order_number: order.order_number,
        customer_name: order.customer_name,
        total_amount: order.total_amount,
        payment_status: order.payment_status,
        order_status: order.order_status,
        created_at: order.created_at,

        stalls: (stallOrders || []).map((stall) => ({
          stall_order_number: stall.stall_order_number,
          stall_name:
            stallNameMap[stall.stall_id] || "CampusKart Stall",
          subtotal: stall.subtotal,
          order_status: stall.order_status,
        })),
      },
    });
  } catch (error) {
    console.error("Order tracking API error:", error);

    return NextResponse.json(
      { error: "Something went wrong while tracking your order." },
      { status: 500 }
    );
  }
}
