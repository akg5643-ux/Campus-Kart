import "server-only";

import { createClient } from "@supabase/supabase-js";
import {
  cashfreeRequest,
  getCashfreeConfig,
} from "@/lib/cashfree";

export function getPaymentDatabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error("Supabase configuration missing.");
  }

  return createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

type CashfreeOrder = {
  order_id: string;
  order_status: string;
  order_amount: number;
  order_currency: string;
};

type CashfreePayment = {
  cf_payment_id: string | number;
  payment_status: string;
  payment_amount: number;
  payment_currency: string;
  order_id: string;
};

export async function confirmCashfreePayment(
  cashfreeOrderId: string,
  expectedPaymentId?: string
) {
  const supabase = getPaymentDatabase();
  const config = getCashfreeConfig();

  const { data: order, error } = await supabase
    .from("orders")
    .select(
      "id,total_amount,payment_gateway,cashfree_order_id"
    )
    .eq("cashfree_order_id", cashfreeOrderId)
    .eq("payment_gateway", "cashfree")
    .maybeSingle();

  if (error || !order) {
    throw new Error("CampusKart order not found.");
  }

  const expectedPrefix =
    config.mode === "sandbox" ? "CK_TEST_" : "CK_";

  if (
    !cashfreeOrderId.startsWith(expectedPrefix) ||
    (config.mode === "production" &&
      cashfreeOrderId.startsWith("CK_TEST_"))
  ) {
    throw new Error("Payment environment mismatch.");
  }

  const encodedId = encodeURIComponent(cashfreeOrderId);

  const gatewayOrder =
    await cashfreeRequest<CashfreeOrder>(
      `/orders/${encodedId}`
    );

  if (
    gatewayOrder.order_id !== cashfreeOrderId ||
    gatewayOrder.order_currency !== "INR" ||
    Number(gatewayOrder.order_amount) !==
      Number(order.total_amount)
  ) {
    throw new Error("Cashfree order details mismatch.");
  }

  if (gatewayOrder.order_status !== "PAID") {
    return {
      success: false,
      payment_status: "pending",
    };
  }

  const payments =
    await cashfreeRequest<CashfreePayment[]>(
      `/orders/${encodedId}/payments`
    );

  const successfulPayment = payments.find(
    (payment) =>
      payment.payment_status === "SUCCESS" &&
      payment.order_id === cashfreeOrderId &&
      payment.payment_currency === "INR" &&
      Number(payment.payment_amount) ===
        Number(order.total_amount) &&
      (!expectedPaymentId ||
        String(payment.cf_payment_id) === expectedPaymentId)
  );

  if (!successfulPayment) {
    throw new Error(
      "Matching successful payment not found."
    );
  }

  const { data, error: confirmError } =
    await supabase.rpc(
      "confirm_campuskart_cashfree_payment",
      {
        p_order_id: order.id,
        p_cashfree_order_id: cashfreeOrderId,
        p_cashfree_payment_id: String(
          successfulPayment.cf_payment_id
        ),
        p_paid_amount: Number(
          successfulPayment.payment_amount
        ),
      }
    );

  if (confirmError) {
    console.error(
      "Payment confirmation:",
      confirmError.message
    );

    throw new Error(
      "Unable to confirm payment in CampusKart."
    );
  }

  return {
    ...data,
    total_amount: Number(order.total_amount),
  };
}