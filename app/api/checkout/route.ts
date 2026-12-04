
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: Request) {
  try {
    // Read private Supabase configuration
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      console.error("Missing private Supabase server configuration");

      return NextResponse.json(
        { error: "Checkout service is not configured." },
        { status: 500 }
      );
    }

    // Read request body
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

    // Validate customer name
    if (!customerName || customerName.length > 100) {
      return NextResponse.json(
        { error: "Please enter a valid customer name." },
        { status: 400 }
      );
    }

    // Validate phone number
    if (
      !/^[0-9+\-\s()]{7,20}$/.test(customerPhone)
    ) {
      return NextResponse.json(
        { error: "Please enter a valid phone number." },
        { status: 400 }
      );
    }

    // Validate email if provided
    if (
      customerEmail.length > 254 ||
      (customerEmail !== "" &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail))
    ) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    // Validate cart
    if (
      !Array.isArray(items) ||
      items.length === 0 ||
      items.length > 50
    ) {
      return NextResponse.json(
        { error: "Your cart is empty or contains too many items." },
        { status: 400 }
      );
    }

    // Validate product IDs and quantities
    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    const validItems = items.every(
      (item: any) =>
        item &&
        typeof item.product_id === "string" &&
        uuidPattern.test(item.product_id) &&
        Number.isInteger(item.quantity) &&
        item.quantity >= 1 &&
        item.quantity <= 99
    );

    if (!validItems) {
      return NextResponse.json(
        { error: "One or more cart items are invalid." },
        { status: 400 }
      );
    }

    // Create Supabase server client
    const supabase = createClient(
      supabaseUrl,
      serviceRoleKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    // Create order using the secure database function.
    // Product prices and totals are calculated by the database.
    const { data, error } = await supabase.rpc(
      "create_pending_campuskart_order",
      {
        p_customer_name: customerName,
        p_customer_phone: customerPhone,
        p_customer_email: customerEmail || null,
        p_items: items.map(
          (item: {
            product_id: string;
            quantity: number;
          }) => ({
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
      !data ||
      !data.order_id ||
      !data.order_number ||
      !data.tracking_token ||
      data.total_amount === undefined
    ) {
      console.error("Checkout returned incomplete order data.");

      return NextResponse.json(
        { error: "Order creation returned incomplete information." },
        { status: 500 }
      );
    }

    // Return successfully created order
    return NextResponse.json(
      {
        success: true,
        order: data,
      },
      {
        status: 201,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Checkout API error:", error);

    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}
