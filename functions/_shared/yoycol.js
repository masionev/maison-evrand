// Server-side Yoycol API v4 client for Cloudflare Pages Functions.
//
// Authentication follows the official Yoycol API v4 documentation
// (https://www.yoycol.com/api/v4/redoc): HMAC-SHA256 request signing,
// version 4.0. Credentials are read only from the Pages environment
// (YOYCOL_ACCESS_KEY / YOYCOL_SECRET_KEY) and are never returned to
// callers, logged, or sent to the browser. The secret key itself is
// never transmitted; only the Base64 signature is sent.

const YOYCOL_BASE_URL = "https://www.yoycol.com";
const YOYCOL_ALGORITHM = "HmacSHA256";
const YOYCOL_VERSION = "4.0";
const NONCE_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

export function yoycolConfigured(env) {
  return Boolean(env?.YOYCOL_ACCESS_KEY && env?.YOYCOL_SECRET_KEY);
}

// Explicit opt-in gate for real POST /api/2025/open/v4/orders submissions.
// Remains disabled unless the operator sets YOYCOL_ORDER_SUBMIT_ENABLED="true"
// in the target Cloudflare Pages environment.
export function yoycolOrderSubmitEnabled(env) {
  return env?.YOYCOL_ORDER_SUBMIT_ENABLED === "true";
}

function randomNonce(length = 32) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let nonce = "";
  for (const byte of bytes) {
    nonce += NONCE_ALPHABET[byte % NONCE_ALPHABET.length];
  }
  return nonce;
}

function base64Encode(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

async function signRequest(env, { method, path, query }) {
  const accessKey = env.YOYCOL_ACCESS_KEY;
  const timestamp = Date.now().toString();
  const nonce = randomNonce(32);

  const lines = [
    `method=${method}`,
    `path=${path}`,
    `timestamp=${timestamp}`,
    `nonce=${nonce}`,
    `accessKey=${accessKey}`,
    `algorithm=${YOYCOL_ALGORITHM}`,
    `version=${YOYCOL_VERSION}`,
  ];

  const queryKeys = Object.keys(query || {}).sort();
  if (queryKeys.length > 0) {
    const params = queryKeys
      .map((key) => `${key}=${query[key]}`)
      .join("&");
    lines.push(`params=${params}`);
  }

  const signatureData = lines.join("\n");
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(env.YOYCOL_SECRET_KEY),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = base64Encode(
    await crypto.subtle.sign(
      "HMAC",
      key,
      new TextEncoder().encode(signatureData),
    ),
  );

  return {
    "X-API-Access-Key": accessKey,
    "X-API-Timestamp": timestamp,
    "X-API-Nonce": nonce,
    "X-API-Signature": signature,
    "X-API-Algorithm": YOYCOL_ALGORITHM,
    "X-API-Version": YOYCOL_VERSION,
  };
}

// Performs one signed Yoycol API request. `path` is the documented API
// path (for example "/api/2025/open/v4/shipping/levels"), `query` is
// an optional object of query parameters, and `body` is an optional JSON
// payload for POST/PUT requests. Per Yoycol Open API v4 documentation,
// the request body is NOT included in the HMAC-SHA256 signatureData.
// Returns the HTTP status and the parsed JSON body (or null when the body
// is not JSON). Throws only on network failure or timeout; callers decide
// how to report it.
export async function yoycolRequest(env, { method = "GET", path, query, body }) {
  if (!yoycolConfigured(env)) {
    throw new Error("Yoycol credentials are not configured.");
  }

  const headers = await signRequest(env, { method, path, query });
  const queryString = new URLSearchParams(query || {}).toString();
  const url = YOYCOL_BASE_URL + path + (queryString ? `?${queryString}` : "");
  const requestHeaders = { ...headers, Accept: "application/json" };
  const fetchOptions = {
    method,
    headers: requestHeaders,
    signal: AbortSignal.timeout(15000),
  };

  if (body !== undefined) {
    requestHeaders["Content-Type"] = "application/json";
    fetchOptions.body = JSON.stringify(body);
  }

  const response = await fetch(url, fetchOptions);

  const responseBody = await response.json().catch(() => null);
  return { httpStatus: response.status, body: responseBody };
}

// Authentication test using the documented read-only endpoint
// GET /api/2025/open/v4/shipping/levels, which takes no parameters.
// Yoycol's documented success envelope uses code "100000".
export async function testYoycolConnection(env) {
  const { httpStatus, body } = await yoycolRequest(env, {
    method: "GET",
    path: "/api/2025/open/v4/shipping/levels",
  });

  const code = body?.code != null ? String(body.code) : null;
  const ok = httpStatus >= 200 && httpStatus < 300 && code === "100000";

  // Distinguish "authentication works" from "this endpoint succeeded".
  // Per the docs, 310002 is returned when an Account API Key (read-only,
  // order endpoints only) calls a store-key endpoint such as shipping:
  // the key was recognised, but that key type cannot use this endpoint.
  // Codes 300001-300012 are the documented authentication errors
  // (signature, timestamp, nonce, keys, replay check and token).
  let authentication = "unknown";
  let interpretation =
    "Yoycol returned an unexpected response; authentication could not be confirmed from it.";
  if (ok) {
    authentication = "accepted";
    interpretation =
      "Authentication succeeded and the read-only shipping-levels request was accepted.";
  } else if (code === "310002") {
    authentication = "accepted";
    interpretation =
      "Authentication appears to have been accepted, but this key type cannot use the shipping endpoint (310002). This is the documented behaviour for an Account API Key; a store API key is needed for catalogue and shipping, or the test should use an order endpoint.";
  } else if (code && /^3000(0[1-9]|1[0-2])$/.test(code)) {
    authentication = "rejected";
    interpretation =
      "Yoycol rejected the signed request as an authentication error (documented range 300001-300012: signature, timestamp, nonce, keys, replay check or token).";
  }

  return {
    ok,
    authentication,
    interpretation,
    http_status: httpStatus,
    yoycol_code: code,
    yoycol_message:
      typeof body?.msg === "string" ? body.msg.slice(0, 300) : null,
    shipping_levels_count: Array.isArray(body?.data) ? body.data.length : null,
  };
}
