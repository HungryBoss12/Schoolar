export type ClickMode = "stub" | "live";

export type ClickEnv = {
  CLICK_MODE?: string;
  CLICK_MERCHANT_ID?: string;
  CLICK_SERVICE_ID?: string;
  CLICK_SECRET_KEY?: string;
  CLICK_STUB_SECRET?: string;
};

export type ClickPrepareInput = {
  bookingId: string;
  amount: number;
  returnUrl: string;
};

export type ClickPrepareResult =
  | { mode: "stub"; checkoutUrl: string }
  | { mode: "live"; checkoutUrl: string };

export type ClickWebhookPayload = {
  bookingId: string;
  amount?: number;
  signature?: string;
  stubSecret?: string;
};

export function clickMode(env: ClickEnv): ClickMode {
  return env.CLICK_MODE === "live" ? "live" : "stub";
}

export function prepareClickCheckout(
  env: ClickEnv,
  input: ClickPrepareInput,
): ClickPrepareResult {
  const mode = clickMode(env);
  if (mode === "stub") {
    const url = new URL(input.returnUrl);
    url.searchParams.set("click", "stub");
    url.searchParams.set("booking", input.bookingId);
    return { mode, checkoutUrl: url.toString() };
  }
  if (!env.CLICK_MERCHANT_ID || !env.CLICK_SERVICE_ID || !env.CLICK_SECRET_KEY) {
    throw new Error("Click live mode is missing merchant credentials.");
  }
  const checkout = new URL("https://my.click.uz/services/pay");
  checkout.searchParams.set("merchant_id", env.CLICK_MERCHANT_ID);
  checkout.searchParams.set("service_id", env.CLICK_SERVICE_ID);
  checkout.searchParams.set("amount", String(input.amount));
  checkout.searchParams.set("transaction_param", input.bookingId);
  checkout.searchParams.set("return_url", input.returnUrl);
  return { mode, checkoutUrl: checkout.toString() };
}

export async function verifyClickWebhook(
  env: ClickEnv,
  payload: ClickWebhookPayload,
) {
  if (!payload.bookingId) return false;
  if (clickMode(env) === "stub") {
    return !!env.CLICK_STUB_SECRET && payload.stubSecret === env.CLICK_STUB_SECRET;
  }
  if (!env.CLICK_SECRET_KEY || !payload.signature) return false;
  const raw = `${payload.bookingId}:${payload.amount ?? ""}:${env.CLICK_SECRET_KEY}`;
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(raw),
  );
  const hex = [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  return hex === payload.signature;
}
