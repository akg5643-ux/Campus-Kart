import { NextResponse } from "next/server";

import { verifyCashfreeWebhook, parseCashfreeJson } from "@/lib/cashfree";

import { confirmCashfreePayment } from "@/lib/cashfree-payment";

export async function POST(request: Request) {
  console.info("Cashfree webhook request received", {
    timestamp: new Date().toISOString(),
    hasSignature: request.headers.has("x-webhook-signature"),
    hasTimestamp: request.headers.has("x-webhook-timestamp"),
    version: request.headers.get("x-webhook-version"),
  });

  
  try {
    const signature = request.headers.get("x-webhook-signature") || "";

    const timestamp = request.headers.get("x-webhook-timestamp") || "";

    // Signature verification requires the raw body.
    const rawBody = await request.text();

    if (!verifyCashfreeWebhook(rawBody, timestamp, signature)) {
      return NextResponse.json(
        { error: "Invalid webhook signature." },
        { status: 401 },
      );
    }

    const event = parseCashfreeJson(rawBody) as {
      type?: string;
      data?: {
        order?: {
          order_id?: string;
        };
        payment?: {
          cf_payment_id?: string | number;
          payment_status?: string;
        };
      };
    };
    if (event.type !== "PAYMENT_SUCCESS_WEBHOOK") {
      return NextResponse.json({
        received: true,
        ignored: true,
      });
    }

    const cashfreeOrderId = event.data?.order?.order_id;

    const payment = event.data?.payment;

    if (
      typeof cashfreeOrderId !== "string" ||
      !/^CK_(TEST_)?[a-f0-9]{32}$/i.test(cashfreeOrderId) ||
      !payment?.cf_payment_id ||
      payment.payment_status !== "SUCCESS"
    ) {
      return NextResponse.json(
        { error: "Invalid payment event." },
        { status: 400 },
      );
    }

    const result = await confirmCashfreePayment(
      cashfreeOrderId,
      String(payment.cf_payment_id),
    );

    if (!result.success) {
      return NextResponse.json(
        { error: "Payment confirmation pending." },
        { status: 503 },
      );
    }

    console.info("Cashfree payment confirmed:", cashfreeOrderId);

    return NextResponse.json({
      received: true,
      success: true,
    });
  } catch (error) {
    console.error(
      "Cashfree webhook:",
      error instanceof Error ? error.message : "Unknown error",
    );

    return NextResponse.json(
      { error: "Webhook processing failed." },
      { status: 500 },
    );
  }
}

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "CampusKart Cashfree Webhook",
  });
}