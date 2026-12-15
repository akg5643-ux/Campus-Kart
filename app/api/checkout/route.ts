import { NextResponse } from "next/server";

import { cashfreeRequest, getCashfreeConfig } from "@/lib/cashfree";

import { getPaymentDatabase } from "@/lib/cashfree-payment";

type CashfreeCreateOrderResponse = {
  order_id: string;
  payment_session_id: string;
  order_status: string;
};

export async function POST(request: Request) {
  try {
    const config = getCashfreeConfig();
    const supabase = getPaymentDatabase();

    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");

    if (!siteUrl) {
      throw new Error("Site URL is missing.");
    }

    const body = await request.json();

    const customerName =
      typeof body.customer_name === "string" ? body.customer_name.trim() : "";

    let customerPhone =
      typeof body.customer_phone === "string"
        ? body.customer_phone.replace(/\D/g, "")
        : "";

    if (customerPhone.length === 12 && customerPhone.startsWith("91")) {
      customerPhone = customerPhone.slice(2);
    }

    const customerEmail =
      typeof body.customer_email === "string" ? body.customer_email.trim() : "";

    const items = body.items;

    if (!customerName || customerName.length > 100) {
      return NextResponse.json(
        { error: "Enter a valid customer name." },
        { status: 400 },
      );
    }

    if (!/^[6-9]\d{9}$/.test(customerPhone)) {
      return NextResponse.json(
        { error: "Enter a valid 10-digit mobile number." },
        { status: 400 },
      );
    }

    if (
      customerEmail.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)
    ) {
      return NextResponse.json(
        { error: "Enter a valid email address." },
        { status: 400 },
      );
    }

    if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
      return NextResponse.json({ error: "Invalid cart." }, { status: 400 });
    }

    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    const quantities = new Map<string, number>();

    for (const item of items) {
      if (
        !item ||
        typeof item.product_id !== "string" ||
        !uuidPattern.test(item.product_id) ||
        !Number.isInteger(item.quantity) ||
        item.quantity < 1 ||
        item.quantity > 99
      ) {
        return NextResponse.json(
          { error: "Invalid product or quantity." },
          { status: 400 },
        );
      }

      const productId = item.product_id.toLowerCase();

      const quantity = (quantities.get(productId) || 0) + item.quantity;

      if (quantity > 99) {
        return NextResponse.json(
          { error: "Maximum quantity exceeded." },
          { status: 400 },
        );
      }

      quantities.set(productId, quantity);
    }

    const validatedItems = Array.from(quantities, ([product_id, quantity]) => ({
      product_id,
      quantity,
    }));

    // Prices are calculated inside Supabase.
    const { data, error } = await supabase.rpc(
      "create_pending_campuskart_order",
      {
        p_customer_name: customerName,
        p_customer_phone: customerPhone,
        p_customer_email: customerEmail,
        p_items: validatedItems,
      },
    );

    if (error || !data?.order_id || !data?.tracking_token) {
      console.error("Checkout database error:", error?.message);

      return NextResponse.json(
        {
          error: "Unable to create order. Check product availability.",
        },
        { status: 400 },
      );
    }

    const amount = Number(data.total_amount);

    if (!Number.isFinite(amount) || amount < 1) {
      throw new Error("Invalid order amount.");
    }

    const prefix = config.mode === "sandbox" ? "CK_TEST_" : "CK_";

    const cashfreeOrderId = prefix + data.order_id.replace(/-/g, "");

    // Link the local order before opening payment.
    const { data: linkedOrder, error: updateError } = await supabase
      .from("orders")
      .update({
        cashfree_order_id: cashfreeOrderId,
        payment_gateway: "cashfree",
        payment_method: "CASHFREE",
      })
      .eq("id", data.order_id)
      .eq("payment_status", "pending")
      .select("id")
      .single();

    if (updateError || !linkedOrder) {
      throw new Error("Unable to link Cashfree order.");
    }

    const orderMeta: {
      return_url: string;
      notify_url?: string;
    } = {
      return_url: `${siteUrl}/payment?order_id={order_id}`,
    };

    // Cashfree cannot send webhooks to localhost.
    const webhookUrl = process.env.CASHFREE_WEBHOOK_URL;

    if (webhookUrl) {
      orderMeta.notify_url = webhookUrl;
    } else if (siteUrl.startsWith("https://")) {
      orderMeta.notify_url = `${siteUrl}/api/payment/webhook`;
    }

    console.log("CASHFREE ORDER CONFIG:", {
      mode: config.mode,
      order_id: cashfreeOrderId,
      return_url: orderMeta.return_url,
      notify_url: orderMeta.notify_url,
    });

    const cashfreeOrder = await cashfreeRequest<CashfreeCreateOrderResponse>(
      "/orders",
      "POST",
      {
        order_id: cashfreeOrderId,
        order_amount: amount,
        order_currency: "INR",

        customer_details: {
          customer_id: data.order_id,
          customer_name: customerName,
          customer_email: customerEmail,
          customer_phone: customerPhone,
        },

        order_meta: orderMeta,

        order_note: `CampusKart Order ${data.order_number}`,
      },
    );

    if (
      cashfreeOrder.order_id !== cashfreeOrderId ||
      !cashfreeOrder.payment_session_id
    ) {
      throw new Error("Cashfree payment session not created.");
    }

    return NextResponse.json(
      {
        success: true,
        order: {
          ...data,
          cashfree_order_id: cashfreeOrderId,
          payment_session_id: cashfreeOrder.payment_session_id,
          cashfree_mode: config.mode,
          customer_name: customerName,
          customer_email: customerEmail,
          customer_phone: customerPhone,
        },
      },
      {
        status: 201,
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (error) {
    console.error(
      "Cashfree checkout:",
      error instanceof Error ? error.message : "Unknown error",
    );

    return NextResponse.json(
      {
        error: "Unable to initialise payment. Please try again.",
      },
      { status: 500 },
    );
  }
}
