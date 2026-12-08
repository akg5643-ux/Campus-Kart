
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import Razorpay from "razorpay";
import crypto from "crypto";

export async function POST(request: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!supabaseUrl || !serviceRoleKey || !keyId || !keySecret) {
      console.error("Payment verification configuration is incomplete.");
      return NextResponse.json(
        { error: "Payment verification service is not configured." },
        { status: 500 }
      );
    }

    const body = await request.json();

    const orderId = body.order_id;
    const razorpayOrderId = body.razorpay_order_id;
    const razorpayPaymentId = body.razorpay_payment_id;
    const razorpaySignature = body.razorpay_signature;

    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (
      typeof orderId !== "string" ||
      !uuidPattern.test(orderId) ||
      typeof razorpayOrderId !== "string" ||
      typeof razorpayPaymentId !== "string" ||
      typeof razorpaySignature !== "string"
    ) {
      return NextResponse.json(
        { error: "Invalid payment verification details." },
        { status: 400 }
      );
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    // Get the expected Razorpay order ID and amount from our database.
    const { data: campusOrder, error: orderError } = await supabase
      .from("orders")
      .select(
        "id, order_number, total_amount, payment_status, razorpay_order_id"
      )
      .eq("id", orderId)
      .maybeSingle();

    if (orderError || !campusOrder) {
      console.error("Payment verification: CampusKart order lookup failed.");
      return NextResponse.json(
        { error: "CampusKart order could not be found." },
        { status: 404 }
      );
    }

    if (campusOrder.razorpay_order_id !== razorpayOrderId) {
      console.warn("Payment verification: Razorpay order ID mismatch.", {
        orderNumber: campusOrder.order_number,
      });

      return NextResponse.json(
        { error: "Payment details do not match this order." },
        { status: 400 }
      );
    }

    // Verify HMAC using the Razorpay order ID stored in our database.
    const expectedSignature = crypto
      .createHmac("sha256", keySecret)
      .update(`${campusOrder.razorpay_order_id}|${razorpayPaymentId}`)
      .digest("hex");

    const expectedBuffer = Buffer.from(expectedSignature, "hex");
    const receivedBuffer = Buffer.from(razorpaySignature, "hex");

    if (
      expectedBuffer.length !== receivedBuffer.length ||
      !crypto.timingSafeEqual(expectedBuffer, receivedBuffer)
    ) {
      console.warn("Payment verification: Signature validation failed.", {
        orderNumber: campusOrder.order_number,
      });

      return NextResponse.json(
        { error: "Payment signature verification failed." },
        { status: 400 }
      );
    }

    const razorpay = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });

    // Fetch payment details directly from Razorpay.
    const payment = await razorpay.payments.fetch(razorpayPaymentId);

    const expectedAmount = Math.round(
      Number(campusOrder.total_amount) * 100
    );

    if (
      payment.order_id !== campusOrder.razorpay_order_id ||
      payment.amount !== expectedAmount ||
      payment.currency !== "INR"
    ) {
      console.error("Payment verification: Amount or order mismatch.", {
        orderNumber: campusOrder.order_number,
      });

      return NextResponse.json(
        { error: "The payment amount or order does not match." },
        { status: 400 }
      );
    }

    // Only captured payments are allowed to confirm orders and issue coupons.
    if (payment.status !== "captured") {
      console.info("Razorpay payment is not captured yet:", {
        orderNumber: campusOrder.order_number,
        paymentStatus: payment.status,
      });

      return NextResponse.json(
        {
          error:
            "Payment has not been captured yet. Please wait a moment and try again.",
        },
        { status: 409 }
      );
    }

    const { data: confirmation, error: confirmationError } =
      await supabase.rpc("confirm_campuskart_razorpay_payment", {
        p_order_id: orderId,
        p_razorpay_order_id: razorpayOrderId,
        p_razorpay_payment_id: razorpayPaymentId,
      });

    if (confirmationError || !confirmation?.success) {
      console.error(
        "Payment confirmation database error:",
        confirmationError?.message || "Confirmation failed"
      );

      return NextResponse.json(
        { error: "Payment received, but order confirmation is pending. Please contact the event team." },
        { status: 500 }
      );
    }

    console.info("CampusKart payment confirmed and coupon issued:", {
      orderNumber: campusOrder.order_number,
    });

    return NextResponse.json(
      {
        success: true,
        order_number: confirmation.order_number,
        coupon_code: confirmation.coupon_code,
        payment_status: "verified",
      },
      {
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    console.error(
      "Payment verification API error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return NextResponse.json(
      { error: "Unable to verify payment right now. Please contact the event team if money was deducted." },
      { status: 500 }
    );
  }
}
