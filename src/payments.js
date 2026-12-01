/**
 * Bill payments through Square.
 *
 * In the browser, Square's Web Payments SDK turns the card into a one-time
 * token — card numbers never reach this Worker. This file charges that token
 * through Square's Payments API, using the secret access token that lives only
 * here, never in the page.
 *
 * Settings (wrangler.jsonc "vars" — public values):
 *   SQUARE_ENVIRONMENT     "sandbox" (test cards, no real money) | "production"
 *   SQUARE_APPLICATION_ID  from the Square Developer dashboard
 *   SQUARE_LOCATION_ID     from the Square Developer dashboard
 *   TURNSTILE_SITE_KEY     bot check; leave empty to switch it off
 *   PAY_MIN_DOLLARS        smallest payment accepted (default 1)
 *   PAY_MAX_DOLLARS        largest payment accepted (default 100000)
 *
 * Secrets (`npx wrangler secret put NAME`, or .dev.vars locally — never committed):
 *   SQUARE_ACCESS_TOKEN    Square's secret token for the same environment
 *   TURNSTILE_SECRET       required whenever TURNSTILE_SITE_KEY is set
 *
 * Testing only: SQUARE_API_BASE overrides Square's API host, so the charge
 * path can be exercised against a local mock.
 */

// From Square's CreatePayment reference.
const SQUARE_VERSION = "2026-11-18";
const API_BASE = {
  sandbox: "https://connect.squareupsandbox.com",
  production: "https://connect.squareup.com",
};
const SDK_URL = {
  sandbox: "https://sandbox.web.squarecdn.com/v1/square.js",
  production: "https://web.squarecdn.com/v1/square.js",
};

const PHONE = "(828) 262-5593";

// Square error codes -> what to tell the customer. Square's own wording is
// written for developers; these say what happened and what to do next.
const CARD_MESSAGES = {
  CVV_FAILURE: "The security code (CVV) didn't match the card. Please check it and try again.",
  INVALID_EXPIRATION: "The expiration date isn't valid. Please check it and try again.",
  CARD_EXPIRED: "That card has expired. Please use a different card.",
  INSUFFICIENT_FUNDS: "The card was declined for insufficient funds. Please try a different card.",
  INVALID_POSTAL_CODE: "The ZIP code doesn't match the card. Please check it and try again.",
  ADDRESS_VERIFICATION_FAILURE: "The ZIP code doesn't match the card. Please check it and try again.",
  INVALID_CARD: "That card number isn't valid. Please check it and try again.",
  GENERIC_DECLINE: "The card was declined. Please try a different card, or call us.",
  CARD_DECLINED: "The card was declined. Please try a different card, or call us.",
  CARD_DECLINED_VERIFICATION_REQUIRED: "Your bank needs to verify this payment. Please try again and complete the verification step.",
  TRANSACTION_LIMIT: "This payment is over the card's limit. Please try a different card, or call us.",
  CARD_TOKEN_USED: "Your card entry expired. Please re-enter your card and try again.",
  CARD_TOKEN_EXPIRED: "Your card entry expired. Please re-enter your card and try again.",
  TEMPORARY_ERROR: "The payment service had a temporary problem. Please try again in a moment.",
};
const FALLBACK = `We couldn't process that payment. Please try again, or call us at ${PHONE}.`;

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

function settings(env) {
  const environment = env.SQUARE_ENVIRONMENT === "production" ? "production" : "sandbox";
  const minDollars = Number(env.PAY_MIN_DOLLARS) > 0 ? Number(env.PAY_MIN_DOLLARS) : 1;
  const maxDollars = Number(env.PAY_MAX_DOLLARS) > 0 ? Number(env.PAY_MAX_DOLLARS) : 100000;
  return {
    environment,
    applicationId: env.SQUARE_APPLICATION_ID || "",
    locationId: env.SQUARE_LOCATION_ID || "",
    turnstileSiteKey: env.TURNSTILE_SITE_KEY || "",
    minCents: Math.round(minDollars * 100),
    maxCents: Math.round(maxDollars * 100),
    // Ready only when every piece is present, including a matching secret for
    // the bot check if one is configured.
    ready: Boolean(
      env.SQUARE_APPLICATION_ID && env.SQUARE_LOCATION_ID && env.SQUARE_ACCESS_TOKEN &&
      (!env.TURNSTILE_SITE_KEY || env.TURNSTILE_SECRET)
    ),
  };
}

/** GET /api/pay/config — public values the page needs. Never the secrets. */
export function payConfig(env) {
  const s = settings(env);
  return json(200, {
    ready: s.ready,
    environment: s.environment,
    applicationId: s.ready ? s.applicationId : null,
    locationId: s.ready ? s.locationId : null,
    sdkUrl: SDK_URL[s.environment],
    turnstileSiteKey: s.turnstileSiteKey || null,
    minDollars: s.minCents / 100,
    maxDollars: s.maxCents / 100,
  });
}

/**
 * "1,850.00", "$1850", "1850.5" -> cents as an integer, or null. Parsed as
 * text rather than through floats, so 0.1 + 0.2 never becomes a cent off.
 */
export function toCents(input) {
  const s = String(input ?? "").replace(/[$,\s]/g, "");
  const m = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(s);
  if (!m) return null;
  return Number(m[1]) * 100 + Number((m[2] || "").padEnd(2, "0"));
}

const clean = (v, max) => String(v ?? "").replace(/[\x00-\x1F\x7F]/g, "").trim().slice(0, max);

async function passesTurnstile(env, token, ip) {
  const body = new FormData();
  body.append("secret", env.TURNSTILE_SECRET);
  body.append("response", token);
  if (ip) body.append("remoteip", ip);
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
    const out = await res.json();
    return out.success === true;
  } catch {
    return false;
  }
}

/** POST /api/pay — validate, check for bots, charge through Square. */
export async function handlePay(request, env) {
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405, headers: { allow: "POST" } });
  }

  // Only this site's own payment page may call this.
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) {
    return json(403, { ok: false, message: "This request didn't come from our payment page." });
  }

  const s = settings(env);
  if (!s.ready) {
    return json(503, { ok: false, message: `Online payments aren't available right now. Please call us at ${PHONE}.` });
  }

  let input;
  try {
    input = await request.json();
  } catch {
    return json(400, { ok: false, message: "We couldn't read that payment. Please try again." });
  }

  const sourceId = clean(input.sourceId, 500);
  const idempotencyKey = clean(input.idempotencyKey, 45);
  const invoice = clean(input.invoice, 40);            // Square reference_id: max 40
  const name = clean(input.name, 100);
  const email = clean(input.email, 255);               // Square buyer_email_address: max 255
  const cents = toCents(input.amount);

  if (!invoice) return json(400, { ok: false, message: "Please enter your invoice or job number." });
  if (!name) return json(400, { ok: false, message: "Please enter your name." });
  if (!/^[^@\s]+@[^@\s.]+\.[^@\s]+$/.test(email)) {
    return json(400, { ok: false, message: "That email address doesn't look right. Please check it." });
  }
  if (cents === null) return json(400, { ok: false, message: "Please enter the amount as a number, like 1850.00." });
  if (cents < s.minCents || cents > s.maxCents) {
    const fmt = (c) => (c / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
    return json(400, {
      ok: false,
      message: `Online payments must be between ${fmt(s.minCents)} and ${fmt(s.maxCents)}. For other amounts, please call us at ${PHONE}.`,
    });
  }
  if (!sourceId) return json(400, { ok: false, message: "Please enter your card details." });
  if (!/^[A-Za-z0-9-]{8,45}$/.test(idempotencyKey)) {
    return json(400, { ok: false, message: "We couldn't read that payment. Please reload the page and try again." });
  }

  if (s.turnstileSiteKey) {
    const ok = await passesTurnstile(env, clean(input.turnstileToken, 2048), request.headers.get("cf-connecting-ip"));
    if (!ok) return json(400, { ok: false, message: "Please complete the security check and try again." });
  }

  const base = env.SQUARE_API_BASE || API_BASE[s.environment];
  let res, data;
  try {
    res = await fetch(`${base}/v2/payments`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${env.SQUARE_ACCESS_TOKEN}`,
        "square-version": SQUARE_VERSION,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        source_id: sourceId,
        idempotency_key: idempotencyKey,
        amount_money: { amount: cents, currency: "USD" },
        location_id: s.locationId,
        autocomplete: true,
        reference_id: invoice,
        note: `Invoice ${invoice} — ${name}`.slice(0, 500),
        buyer_email_address: email,
      }),
    });
    data = await res.json();
  } catch (err) {
    // Square may have charged the card even though we never got the answer.
    // Saying "try again" here could charge it twice.
    console.error("square request failed", err?.message);
    return json(502, {
      ok: false,
      unconfirmed: true,
      message: `We couldn't confirm whether your payment went through. Please check your email for a receipt before trying again, or call us at ${PHONE}.`,
    });
  }

  const payment = data?.payment;
  if (res.ok && payment && (payment.status === "COMPLETED" || payment.status === "APPROVED")) {
    return json(200, {
      ok: true,
      paymentId: payment.id,
      amount: (payment.amount_money?.amount ?? cents) / 100,
      receiptUrl: payment.receipt_url || null,
    });
  }

  const code = data?.errors?.[0]?.code || (payment ? `STATUS_${payment.status}` : "UNKNOWN");
  console.error("square payment not completed", code);   // the code only — no customer details
  return json(res.status >= 500 ? 502 : 402, { ok: false, code, message: CARD_MESSAGES[code] || FALLBACK });
}
