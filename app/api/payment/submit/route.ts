
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        { error: "Payment service is not configured." },
        { status: 500 }
      );
    }

    const body = await request.json();

    const orderId = body.order_id;
    const trackingToken = body.tracking_token;
    const paymentReference =
      typeof body.payment_reference === "string"
        ? body.payment_reference.trim()
        : "";

    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (
      typeof orderId !== "string" ||
      typeof trackingToken !== "string" ||
      !uuidPattern.test(orderId) ||
      !uuidPattern.test(trackingToken)
    ) {
      return NextResponse.json(
        { error: "Invalid order information." },
        { status: 400 }
      );
    }

    if (paymentReference.length < 6 || paymentReference.length > 100) {
      return NextResponse.json(
        { error: "Please enter a valid UPI transaction reference." },
        { status: 400 }
      );
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    const { data, error } = await supabase
      .from("orders")
      .update({
        payment_reference: paymentReference,
        payment_status: "verification_pending",
        payment_submitted_at: new Date().toISOString(),
      })
      .eq("id", orderId)
      .eq("tracking_token", trackingToken)
      .eq("payment_status", "pending")
      .is("payment_reference", null)
      .select("order_number");

    if (error) {
      console.error("Payment submission database error:", error);

      return NextResponse.json(
        {
          error:
            error.code === "23505"
              ? "This transaction reference has already been submitted."
              : "Unable to submit payment details. Please try again.",
        },
        { status: error.code === "23505" ? 409 : 500 }
      );
    }

    if (!data || data.length === 0) {
      return NextResponse.json(
        { error: "Order not found or payment details already submitted." },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      order_number: data[0].order_number,
      payment_status: "verification_pending",
      message: "Payment details submitted for admin verification.",
    });
  } catch (error) {
    console.error("Payment submission API error:", error);

    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}
