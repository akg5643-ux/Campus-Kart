
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import Razorpay from "razorpay";

export async function POST(request: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const razorpayKeyId = process.env.RAZORPAY_KEY_ID;
    const razorpayKeySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!supabaseUrl || !serviceRoleKey) {
      console.error("Checkout: Supabase server configuration is missing.");
      return NextResponse.json(
        { error: "Checkout service is not configured." },
        { status: 500 }
      );
    }

    if (!razorpayKeyId || !razorpayKeySecret) {
      console.error("Checkout: Razorpay credentials are missing.");
      return NextResponse.json(
        { error: "Payment gateway is not configured." },
        { status: 500 }
      );
    }

    const body = await request.json();

    const customerName =
      typeof body.customer_name === "string"
        ? body.customer_name.trim()
        : "";

    const customerPhone =
      typeof body.customer_phone === "string"
        ? body.customer_phone.trim()
        : "";

    const customerEmail =
      typeof body.customer_email === "string"
        ? body.customer_email.trim()
        : "";

    const items = body.items;

    if (!customerName || customerName.length > 100) {
      return NextResponse.json(
        { error: "Please enter a valid customer name." },
        { status: 400 }
      );
    }

    if (!/^[0-9+\-\s()]{7,20}$/.test(customerPhone)) {
      return NextResponse.json(
        { error: "Please enter a valid phone number." },
        { status: 400 }
      );
    }

    if (
      customerEmail.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)
    ) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
      return NextResponse.json(
        { error: "Your cart is empty or contains too many items." },
        { status: 400 }
      );
    }

    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    const validItems = items.every(
      (item: { product_id?: unknown; quantity?: unknown }) =>
        item &&
        typeof item.product_id === "string" &&
        uuidPattern.test(item.product_id) &&
        Number.isInteger(item.quantity) &&
        Number(item.quantity) >= 1 &&
        Number(item.quantity) <= 99
    );

    if (!validItems) {
      return NextResponse.json(
        { error: "One or more cart items are invalid." },
        { status: 400 }
      );
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    // The database calculates product prices and validates the one-stall rule.
    const { data, error } = await supabase.rpc(
      "create_pending_campuskart_order",
      {
        p_customer_name: customerName,
        p_customer_phone: customerPhone,
        p_customer_email: customerEmail,
        p_items: items.map(
          (item: { product_id: string; quantity: number }) => ({
            product_id: item.product_id,
            quantity: item.quantity,
          })
        ),
      }
    );

    if (error) {
      console.error("Checkout database error:", error.message);
      return NextResponse.json(
        { error: "Unable to create your order. Please try again." },
        { status: 400 }
      );
    }

    if (
      !data?.order_id ||
      !data?.order_number ||
      data.total_amount === undefined
    ) {
      console.error("Checkout returned incomplete order data.");
      return NextResponse.json(
        { error: "Order creation returned incomplete information." },
        { status: 500 }
      );
    }

    const amountInPaise = Math.round(Number(data.total_amount) * 100);

    if (!Number.isSafeInteger(amountInPaise) || amountInPaise <= 0) {
      console.error("Checkout returned an invalid order amount.");
      return NextResponse.json(
        { error: "The order amount is invalid." },
        { status: 500 }
      );
    }

    const razorpay = new Razorpay({
      key_id: razorpayKeyId,
      key_secret: razorpayKeySecret,
    });

    // Razorpay order creation must happen on the server.
    const razorpayOrder = await razorpay.orders.create({
      amount: amountInPaise,
      currency: "INR",
      receipt: `CK${data.order_number}`,
      notes: {
        campuskart_order_id: data.order_id,
        campuskart_order_number: String(data.order_number),
      },
    });

    // Save the Razorpay order ID against our own order.
    const { error: updateError } = await supabase
      .from("orders")
      .update({
        razorpay_order_id: razorpayOrder.id,
        payment_gateway: "razorpay",
        payment_method: "RAZORPAY",
      })
      .eq("id", data.order_id)
      .eq("payment_status", "pending");

    if (updateError) {
      console.error(
        "Unable to link Razorpay order to CampusKart order:",
        updateError.message
      );

      return NextResponse.json(
        {
          error:
            "Your order was created, but payment setup could not finish. Please contact the event team before placing another order.",
        },
        { status: 500 }
      );
    }

    console.info("Checkout order and Razorpay order created:", {
      orderNumber: data.order_number,
      razorpayOrderId: razorpayOrder.id,
    });

    return NextResponse.json(
      {
        success: true,
        order: {
          ...data,
          razorpay_order_id: razorpayOrder.id,
          razorpay_key_id: razorpayKeyId,
          customer_name: customerName,
          customer_email: customerEmail,
          customer_phone: customerPhone,
        },
      },
      {
        status: 201,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    console.error(
      "Checkout API error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return NextResponse.json(
      { error: "Something went wrong while creating your order." },
      { status: 500 }
    );
  }
}
