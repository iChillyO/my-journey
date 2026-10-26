// ====================================================================
// My Journey — Supabase Edge Function: Google Play Billing RTDN Webhook
// Runtime: Deno / TypeScript
// Purpose: Handles Google Cloud Pub/Sub Real-Time Developer Notifications (RTDN)
//          for subscription lifecycle events (renewals, cancellations, grace
//          periods, revocations, and expirations).
// ====================================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.8";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// Google Play Subscription Notification Types (v3)
const NOTIFICATION_TYPES: Record<number, string> = {
  1: "SUBSCRIPTION_RECOVERED",
  2: "SUBSCRIPTION_RENEWED",
  3: "SUBSCRIPTION_CANCELED",
  4: "SUBSCRIPTION_PURCHASED",
  5: "SUBSCRIPTION_ON_HOLD",
  6: "SUBSCRIPTION_IN_GRACE_PERIOD",
  7: "SUBSCRIPTION_RESTARTED",
  8: "SUBSCRIPTION_PRICE_CHANGE_CONFIRMED",
  9: "SUBSCRIPTION_DEFERRED",
  10: "SUBSCRIPTION_PAUSED",
  11: "SUBSCRIPTION_PAUSE_SCHEDULE_CHANGED",
  12: "SUBSCRIPTION_REVOKED",
  13: "SUBSCRIPTION_EXPIRED",
};

interface PubSubPayload {
  message?: {
    data?: string;
    messageId?: string;
    publishTime?: string;
  };
  subscription?: string;
}

interface DeveloperNotification {
  version?: string;
  packageName?: string;
  eventTimeMillis?: string;
  subscriptionNotification?: {
    version?: string;
    notificationType: number;
    purchaseToken: string;
    subscriptionId: string;
  };
  testNotification?: {
    version?: string;
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), { status: 405, headers: CORS_HEADERS });
  }

  // 1. Optional Shared Secret Verification
  const expectedSecret = Deno.env.get("RTDN_WEBHOOK_SECRET");
  if (expectedSecret) {
    const url = new URL(req.url);
    const providedSecret = url.searchParams.get("secret") || req.headers.get("x-webhook-secret");
    if (providedSecret !== expectedSecret) {
      console.warn("RTDN Webhook unauthorized attempt");
      return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: CORS_HEADERS });
    }
  }

  // 2. Parse Pub/Sub Request Payload
  let payload: PubSubPayload;
  try {
    payload = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "bad_request" }), { status: 400, headers: CORS_HEADERS });
  }

  if (!payload.message?.data) {
    console.warn("RTDN webhook received message without data field");
    // Return 200 to acknowledge invalid messages so Pub/Sub does not endlessly retry
    return new Response(JSON.stringify({ received: true, ignored: true }), { status: 200, headers: CORS_HEADERS });
  }

  // 3. Base64 Decode Developer Notification
  let notification: DeveloperNotification;
  try {
    const decodedStr = atob(payload.message.data);
    notification = JSON.parse(decodedStr);
  } catch (err) {
    console.error("Failed to decode RTDN notification data:", err);
    return new Response(JSON.stringify({ received: true, error: "decode_failed" }), { status: 200, headers: CORS_HEADERS });
  }

  // Handle Google Play Test Notifications
  if (notification.testNotification) {
    console.log("[RTDN Webhook] Received Google Play test ping. System is operational.");
    return new Response(JSON.stringify({ success: true, test: true }), { status: 200, headers: CORS_HEADERS });
  }

  const subNotif = notification.subscriptionNotification;
  if (!subNotif || !subNotif.purchaseToken) {
    console.log("[RTDN Webhook] No subscriptionNotification in payload. Ignored.");
    return new Response(JSON.stringify({ received: true, ignored: true }), { status: 200, headers: CORS_HEADERS });
  }

  const notificationType = subNotif.notificationType;
  const typeName = NOTIFICATION_TYPES[notificationType] || `UNKNOWN_${notificationType}`;
  const purchaseToken = subNotif.purchaseToken;
  const subscriptionId = subNotif.subscriptionId;

  console.log(`[RTDN Webhook] Event: ${typeName} (${notificationType}) for product: ${subscriptionId}`);

  // 4. Initialize Database Admin Client
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !supabaseServiceKey) {
    console.error("Missing Supabase backend credentials");
    return new Response(JSON.stringify({ error: "server_misconfigured" }), { status: 500, headers: CORS_HEADERS });
  }

  const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

  // 5. Hash Purchase Token to Locate Corresponding Purchase Record
  const tokenHash = await sha256(purchaseToken.trim());

  const { data: purchaseRecord, error: findError } = await supabaseAdmin
    .from("billing_purchases")
    .select("user_id, product_id, purchase_state, id")
    .eq("purchase_token_hash", tokenHash)
    .maybeSingle();

  if (findError || !purchaseRecord) {
    console.warn(`[RTDN Webhook] Purchase token hash ${tokenHash.slice(0, 10)}... not found in billing_purchases.`);
    // Acknowledge Pub/Sub so it stops retrying for unlinked tokens
    return new Response(JSON.stringify({ received: true, status: "token_not_found" }), { status: 200, headers: CORS_HEADERS });
  }

  const userId = purchaseRecord.user_id;

  // 6. Map Google Play Notification Type to Entitlement Action
  let newPlan = "plus";
  let newStatus = "active";
  let updatePurchaseState = "active";

  switch (notificationType) {
    case 1: // SUBSCRIPTION_RECOVERED
    case 2: // SUBSCRIPTION_RENEWED
    case 4: // SUBSCRIPTION_PURCHASED
    case 7: // SUBSCRIPTION_RESTARTED
      newPlan = "plus";
      newStatus = "active";
      updatePurchaseState = "active";
      break;

    case 3: // SUBSCRIPTION_CANCELED
      // User cancelled auto-renew, but retains access until expiration
      newPlan = "plus";
      newStatus = "cancelled";
      updatePurchaseState = "cancelled";
      break;

    case 5: // SUBSCRIPTION_ON_HOLD
      newPlan = "plus";
      newStatus = "on_hold";
      updatePurchaseState = "on_hold";
      break;

    case 6: // SUBSCRIPTION_IN_GRACE_PERIOD
      newPlan = "plus";
      newStatus = "grace_period";
      updatePurchaseState = "grace_period";
      break;

    case 10: // SUBSCRIPTION_PAUSED
      newPlan = "plus";
      newStatus = "paused";
      updatePurchaseState = "paused";
      break;

    case 12: // SUBSCRIPTION_REVOKED
    case 13: // SUBSCRIPTION_EXPIRED
      // Downgrade to Free plan (NEVER deleting personal notes or blocking local data)
      newPlan = "free";
      newStatus = "expired";
      updatePurchaseState = "expired";
      break;

    default:
      console.log(`[RTDN Webhook] Notification type ${notificationType} does not require plan state modification.`);
      break;
  }

  // 7. Update billing_purchases record
  await supabaseAdmin
    .from("billing_purchases")
    .update({
      purchase_state: updatePurchaseState,
      updated_at: new Date().toISOString(),
    })
    .eq("id", purchaseRecord.id);

  // 8. Update user_entitlements record
  const updateFields: Record<string, unknown> = {
    plan: newPlan,
    status: newStatus,
    updated_at: new Date().toISOString(),
  };

  if (newPlan === "plus" && (notificationType === 2 || notificationType === 1)) {
    // Extend expiry by 1 month or 1 year
    const addMs = subscriptionId === "plus_annual" ? 365 * 24 * 60 * 60 * 1000 : 30 * 24 * 60 * 60 * 1000;
    updateFields.expires_at = new Date(Date.now() + addMs).toISOString();
  } else if (newPlan === "free") {
    updateFields.expires_at = new Date().toISOString();
  }

  await supabaseAdmin
    .from("user_entitlements")
    .update(updateFields)
    .eq("user_id", userId);

  // 9. If Plan Renewed or Recovered, Ensure Period Has 100 Allocated Credits
  if (newPlan === "plus" && newStatus === "active") {
    await supabaseAdmin.rpc("get_or_create_current_period", { p_user_id: userId });
  }

  console.log(`[RTDN Webhook] Successfully updated user ${userId} entitlement to plan: ${newPlan}, status: ${newStatus}`);

  return new Response(JSON.stringify({
    success: true,
    eventType: typeName,
    userId,
    newPlan,
    newStatus,
  }), {
    status: 200,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
});

async function sha256(str: string): Promise<string> {
  const buf = new TextEncoder().encode(str);
  const hash = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
