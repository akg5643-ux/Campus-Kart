import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { parse, isLosslessNumber } from "lossless-json";

export function getCashfreeConfig() {
  const appId = process.env.CASHFREE_APP_ID;
  const secretKey = process.env.CASHFREE_SECRET_KEY;
  const mode = process.env.CASHFREE_ENV;

  if (!appId || !secretKey) {
    throw new Error("Cashfree credentials are missing.");
  }

  if (mode !== "sandbox" && mode !== "production") {
    throw new Error("Invalid CASHFREE_ENV.");
  }

  return {
    appId,
    secretKey,
    mode,
    baseUrl:
      mode === "production"
        ? "https://api.cashfree.com/pg"
        : "https://sandbox.cashfree.com/pg",
  };
}

export function parseCashfreeJson(raw: string) {
  return parse(raw, (key, value) => {
    if (isLosslessNumber(value)) {
      if (key === "cf_payment_id" || key === "cf_order_id") {
        return value.toString();
      }

      return Number(value.toString());
    }

    return value;
  });
}

export async function cashfreeRequest<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const config = getCashfreeConfig();

  const response = await fetch(`${config.baseUrl}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "x-client-id": config.appId,
      "x-client-secret": config.secretKey,
      "x-api-version": "2025-01-01",
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    console.error("Cashfree API error:", response.status);

    throw new Error(`Cashfree request failed (${response.status}).`);
  }

  return parseCashfreeJson(await response.text()) as T;
}

export function verifyCashfreeWebhook(
  rawBody: string,
  timestamp: string,
  signature: string,
): boolean {
  const { secretKey } = getCashfreeConfig();

  if (!timestamp || !signature) return false;

  const expected = createHmac("sha256", secretKey)
    .update(timestamp + rawBody)
    .digest("base64");

  const expectedBuffer = Buffer.from(expected);
  const receivedBuffer = Buffer.from(signature);

  return (
    expectedBuffer.length === receivedBuffer.length &&
    timingSafeEqual(expectedBuffer, receivedBuffer)
  );
}
