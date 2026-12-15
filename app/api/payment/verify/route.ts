import { NextResponse } from "next/server";

import {
  confirmCashfreePayment,
  getPaymentDatabase,
} from "@/lib/cashfree-payment";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const orderId = body.order_id;
    const cashfreeOrderId = body.cashfree_order_id;
    const trackingToken = body.tracking_token;

    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (
      typeof orderId !== "string" ||
      !uuidPattern.test(orderId) ||
      typeof trackingToken !== "string" ||
      !uuidPattern.test(trackingToken) ||
      typeof cashfreeOrderId !== "string" ||
      !/^CK_(TEST_)?[a-f0-9]{32}$/i.test(cashfreeOrderId)
    ) {
      return NextResponse.json(
        { error: "Invalid order details." },
        { status: 400 }
      );
    }

    const supabase = getPaymentDatabase();

    const { data: order, error } = await supabase
      .from("orders")
      .select("id")
      .eq("id", orderId)
      .eq("tracking_token", trackingToken)
      .eq("cashfree_order_id", cashfreeOrderId)
      .eq("payment_gateway", "cashfree")
      .maybeSingle();

    if (error || !order) {
      return NextResponse.json(
        { error: "Order not found." },
        { status: 404 }
      );
    }

    const result = await confirmCashfreePayment(
      cashfreeOrderId
    );

    return NextResponse.json(result, {
      status: result.success ? 200 : 202,
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error(
      "Cashfree verification:",
      error instanceof Error
        ? error.message
        : "Unknown error"
    );

    return NextResponse.json(
      {
        error:
          "Payment could not be verified yet. Please check again.",
      },
      { status: 500 }
    );
  }
}