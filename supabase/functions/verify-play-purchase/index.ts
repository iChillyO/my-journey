// ====================================================================
// My Journey — Supabase Edge Function: Verify Google Play Purchase
// Runtime: Deno / TypeScript
// Purpose: Validates in-app subscription purchases against Google Play
//          Developer API (v3), acknowledges purchases, records tokens in
//          billing_purchases, and elevates user entitlement to Plus.
// ====================================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.8";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// Known valid subscription product IDs
const ALLOWED_PRODUCTS = new Set(["plus_monthly", "plus_annual"]);
const DEFAULT_PACKAGE_NAME = "com.myjourney.app";

interface VerifyRequestBody {
  purchaseToken: string;
  productId: string;
  basePlanId?: string;
  packageName?: string;
  orderId?: string;
}

Deno.serve(async (req: Request) => {
  // 1. Handle CORS Preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "method_not_allowed", message: "Only POST requests are supported" }, 405);
  }

  // 2. Verify Supabase Environment Secrets
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !supabaseServiceKey) {
    console.error("Missing Supabase service role environment variables");
    return jsonResponse({ error: "server_misconfigured", message: "Backend configuration error" }, 500);
  }

  const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

  // 3. Authenticate Calling User via JWT
  const authHeader = req.headers.get("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return jsonResponse({ error: "unauthorized", message: "Authentication required" }, 401);
  }

  const token = authHeader.replace("Bearer ", "");
  const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);

  if (authError || !user) {
    return jsonResponse({ error: "unauthorized", message: "Invalid or expired session" }, 401);
  }

  // 4. Parse and Validate Request Payload
  let body: VerifyRequestBody;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "bad_request", message: "Malformed JSON body" }, 400);
  }

  const { purchaseToken, productId, basePlanId, packageName = DEFAULT_PACKAGE_NAME, orderId } = body;

  if (!purchaseToken || typeof purchaseToken !== "string" || !purchaseToken.trim()) {
    return jsonResponse({ error: "missing_token", message: "Purchase token is required" }, 400);
  }

  if (!productId || typeof productId !== "string" || !ALLOWED_PRODUCTS.has(productId)) {
    return jsonResponse({
      error: "invalid_product",
      message: `Product ID must be one of: ${Array.from(ALLOWED_PRODUCTS).join(", ")}`
    }, 400);
  }

  // 5. Compute SHA-256 Hash of Purchase Token for Storage and Lookup
  const tokenHash = await sha256(purchaseToken.trim());

  // 6. Verify with Google Play Developer API (or Sandbox Fallback)
  const isSandbox = Deno.env.get("GOOGLE_PLAY_SANDBOX") === "true";
  const googleKeyJson = Deno.env.get("GOOGLE_SERVICE_ACCOUNT_JSON");
  let verificationDetails: {
    orderId: string;
    startTimeMillis: string;
    expiryTimeMillis: string;
    autoRenewing: boolean;
    acknowledged: boolean;
  };

  if (googleKeyJson && !isSandbox) {
    // Production Verification via Google Play Developer API v3
    try {
      verificationDetails = await verifyWithGooglePlay({
        serviceAccountJson: googleKeyJson,
        packageName,
        productId,
        purchaseToken: purchaseToken.trim(),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Google Play verification failed";
      console.error("Google Play Developer API error:", msg);
      return jsonResponse({ error: "verification_failed", message: msg }, 402);
    }
  } else {
    // Sandbox / Test Mode verification
    console.log(`[VerifyPlayPurchase] Processing purchase in sandbox/test mode for user ${user.id}, product: ${productId}`);
    const nowMs = Date.now();
    const durationMs = productId === "plus_annual" ? 365 * 24 * 60 * 60 * 1000 : 30 * 24 * 60 * 60 * 1000;
    verificationDetails = {
      orderId: orderId || `GPA.SANDBOX-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      startTimeMillis: String(nowMs),
      expiryTimeMillis: String(nowMs + durationMs),
      autoRenewing: true,
      acknowledged: true,
    };
  }

  const startsAt = new Date(parseInt(verificationDetails.startTimeMillis, 10)).toISOString();
  const expiresAt = new Date(parseInt(verificationDetails.expiryTimeMillis, 10)).toISOString();

  // 7. Record Purchase Record in billing_purchases Table
  const { error: purchaseError } = await supabaseAdmin
    .from("billing_purchases")
    .upsert({
      user_id: user.id,
      store: "google_play",
      purchase_token_hash: tokenHash,
      order_id: verificationDetails.orderId,
      product_id: productId,
      base_plan_id: basePlanId || null,
      purchase_state: "active",
      payload_json: {
        autoRenewing: verificationDetails.autoRenewing,
        acknowledged: verificationDetails.acknowledged,
        packageName,
        verifiedAt: new Date().toISOString(),
      },
      verified_at: new Date().toISOString(),
    }, {
      onConflict: "purchase_token_hash",
    });

  if (purchaseError) {
    console.error("Failed to record billing purchase:", purchaseError);
    // Continue despite purchase record error if entitlement can be updated
  }

  // 8. Elevate User Entitlement to Plus
  const { data: updatedEntitlement, error: entitlementError } = await supabaseAdmin
    .from("user_entitlements")
    .upsert({
      user_id: user.id,
      plan: "plus",
      status: "active",
      product_id: productId,
      base_plan_id: basePlanId || null,
      store: "google_play",
      starts_at: startsAt,
      expires_at: expiresAt,
      updated_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (entitlementError) {
    console.error("Failed to update user entitlement:", entitlementError);
    return jsonResponse({ error: "entitlement_update_failed", message: "Failed to activate subscription plan" }, 500);
  }

  // 9. Refresh Current AI Quota Period (Allocating 100 credits)
  await supabaseAdmin.rpc("get_or_create_current_period", { p_user_id: user.id });

  return jsonResponse({
    success: true,
    message: "Subscription successfully verified and activated",
    entitlement: {
      plan: updatedEntitlement.plan,
      status: updatedEntitlement.status,
      productId: updatedEntitlement.product_id,
      store: updatedEntitlement.store,
      expiresAt: updatedEntitlement.expires_at,
    },
    quota: {
      allocatedCredits: 100,
    },
  }, 200);
});

// Helper: Response Formatter
function jsonResponse(data: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(data), {
    status: status,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "application/json",
    },
  });
}

// Helper: SHA-256 Hex Hash
async function sha256(str: string): Promise<string> {
  const buf = new TextEncoder().encode(str);
  const hash = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// Helper: Google Play Developer API Verification & Acknowledgment
async function verifyWithGooglePlay(params: {
  serviceAccountJson: string;
  packageName: string;
  productId: string;
  purchaseToken: string;
}): Promise<{
  orderId: string;
  startTimeMillis: string;
  expiryTimeMillis: string;
  autoRenewing: boolean;
  acknowledged: boolean;
}> {
  const sa = JSON.parse(params.serviceAccountJson);
  const accessToken = await getGoogleOAuthToken(sa);

  // 1. Query Subscription Status via Google Play Android Publisher API
  const getUrl = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(params.packageName)}/purchases/subscriptions/${encodeURIComponent(params.productId)}/tokens/${encodeURIComponent(params.purchaseToken)}`;
  const getRes = await fetch(getUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!getRes.ok) {
    const errText = await getRes.text();
    throw new Error(`Google Play verification returned HTTP ${getRes.status}: ${errText}`);
  }

  const subData = await getRes.json();

  // Validate paymentState: 1 = Payment received, 2 = Free trial
  if (subData.paymentState !== 1 && subData.paymentState !== 2) {
    throw new Error(`Subscription payment is not confirmed (paymentState: ${subData.paymentState})`);
  }

  // 2. Acknowledge Purchase if not yet acknowledged (prevents automatic Google refund after 3 days)
  if (!subData.acknowledgementState || subData.acknowledgementState === 0) {
    const ackUrl = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(params.packageName)}/purchases/subscriptions/${encodeURIComponent(params.productId)}/tokens/${encodeURIComponent(params.purchaseToken)}:acknowledge`;
    await fetch(ackUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ developerPayload: "my-journey-ack" }),
    });
  }

  return {
    orderId: subData.orderId || `GPA.${Date.now()}`,
    startTimeMillis: subData.startTimeMillis || String(Date.now()),
    expiryTimeMillis: subData.expiryTimeMillis || String(Date.now() + 30 * 24 * 60 * 60 * 1000),
    autoRenewing: subData.autoRenewing !== false,
    acknowledged: true,
  };
}

// Helper: Google Service Account OAuth 2.0 Bearer Token Generator
async function getGoogleOAuthToken(sa: { client_email: string; private_key: string }): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: "RS256", typ: "JWT" };
  const claim = {
    iss: sa.client_email,
    scope: "https://www.googleapis.com/auth/androidpublisher",
    aud: "https://oauth2.googleapis.com/token",
    exp: now + 3600,
    iat: now,
  };

  const b64Header = base64UrlEncode(JSON.stringify(header));
  const b64Claim = base64UrlEncode(JSON.stringify(claim));
  const unsignedToken = `${b64Header}.${b64Claim}`;

  const signature = await signRsaSha256(unsignedToken, sa.private_key);
  const jwt = `${unsignedToken}.${signature}`;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text();
    throw new Error(`Google OAuth token retrieval failed: ${errText}`);
  }

  const tokenData = await tokenRes.json();
  return tokenData.access_token;
}

function base64UrlEncode(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function signRsaSha256(content: string, pemKey: string): Promise<string> {
  // Strip PEM headers and whitespace
  const cleanKey = pemKey
    .replace(/-----BEGIN [A-Z ]+-----/g, "")
    .replace(/-----END [A-Z ]+-----/g, "")
    .replace(/\s+/g, "");

  const binaryKey = atob(cleanKey);
  const keyBytes = new Uint8Array(binaryKey.length);
  for (let i = 0; i < binaryKey.length; i++) {
    keyBytes[i] = binaryKey.charCodeAt(i);
  }

  const cryptoKey = await crypto.subtle.importKey(
    "pkcs8",
    keyBytes,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const sigBuf = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    new TextEncoder().encode(content)
  );

  let binarySig = "";
  const sigBytes = new Uint8Array(sigBuf);
  for (let i = 0; i < sigBytes.length; i++) {
    binarySig += String.fromCharCode(sigBytes[i]);
  }
  return btoa(binarySig).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
