// ====================================================================
// My Journey — Supabase Edge Function: AI Gateway
// Runtime: Deno / TypeScript
// Purpose: Secure, server-authoritative AI gateway for managed accounts.
//          Validates JWT, verifies consent, enforces atomic quotas,
//          calls OpenAI with server secret, logs usage, and refunds
//          credits on failure.
// ====================================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.8";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Expose-Headers": "Retry-After",
};

// Model configuration & pricing as of Oct 2026:
// OpenAI gpt-4o-mini: $0.15 per 1M input tokens, $0.60 per 1M output tokens
const MODEL_NAME = "gpt-4o-mini";
const PRICE_PER_INPUT_TOKEN = 0.15 / 1_000_000;
const PRICE_PER_OUTPUT_TOKEN = 0.60 / 1_000_000;

// Operation credit weights (authoritative server mapping)
const OPERATION_COSTS: Record<string, number> = {
  grammar: 1,
  refine: 1,
  summarize: 1,
  expand: 1,
  organize_dump: 2,
  goal_plan: 2,
  insights: 1,
};

// Input validation limits
const MAX_INPUT_CHARS = 15_000;
const PROVIDER_TIMEOUT_MS = 25_000;

interface RequestBody {
  operation: string;
  text: string;
  context?: Record<string, unknown>;
  idempotencyKey?: string;
}

Deno.serve(async (req: Request) => {
  // 1. Handle CORS Preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "method_not_allowed", message: "Only POST requests are supported" }, 405);
  }

  // 2. Global AI Kill Switch Check
  if (Deno.env.get("AI_KILL_SWITCH") === "true") {
    return jsonResponse({
      error: "service_unavailable",
      message: "AI services are temporarily paused for maintenance. Core features remain fully operational."
    }, 503);
  }

  // 3. Environment Secrets Verification
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const openaiApiKey = Deno.env.get("OPENAI_API_KEY");

  if (!supabaseUrl || !supabaseServiceKey) {
    console.error("Missing Supabase internal service role environment variables");
    return jsonResponse({ error: "server_misconfigured", message: "Backend service configuration error" }, 500);
  }

  if (!openaiApiKey) {
    console.error("Missing OPENAI_API_KEY secret in Supabase Edge Function environment");
    return jsonResponse({ error: "provider_misconfigured", message: "AI provider secret is not configured" }, 503);
  }

  const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

  // 4. Authenticate Calling User via JWT
  const authHeader = req.headers.get("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return jsonResponse({ error: "unauthorized", message: "Authentication required" }, 401);
  }

  const token = authHeader.replace("Bearer ", "");
  const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);

  if (authError || !user) {
    return jsonResponse({ error: "unauthorized", message: "Invalid or expired session" }, 401);
  }

  // 5. Parse and Validate Request Payload
  let body: RequestBody;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "bad_request", message: "Malformed JSON body" }, 400);
  }

  const { operation, text, context, idempotencyKey } = body;

  if (!operation || typeof operation !== "string" || !OPERATION_COSTS[operation]) {
    return jsonResponse({
      error: "invalid_operation",
      message: `Operation must be one of: ${Object.keys(OPERATION_COSTS).join(", ")}`
    }, 400);
  }

  if (!text || typeof text !== "string" || !text.trim()) {
    return jsonResponse({ error: "empty_text", message: "Text input cannot be empty" }, 400);
  }

  if (text.length > MAX_INPUT_CHARS) {
    return jsonResponse({
      error: "payload_too_large",
      message: `Input text exceeds maximum allowed length of ${MAX_INPUT_CHARS} characters`
    }, 413);
  }

  // 6. Rate Limiting Check (Atomic Burst Protection)
  const limitPerMinute = parseInt(Deno.env.get("AI_RATE_LIMIT_PER_MINUTE") || "10", 10) || 10;
  const limitPerHour = parseInt(Deno.env.get("AI_RATE_LIMIT_PER_HOUR") || "60", 10) || 60;

  const { data: rateLimitResult, error: rateLimitError } = await supabaseAdmin.rpc("check_ai_rate_limit", {
    p_user_id: user.id,
    p_limit_per_minute: limitPerMinute,
    p_limit_per_hour: limitPerHour,
    p_idempotency_key: idempotencyKey || null,
  });

  if (rateLimitError) {
    console.error("check_ai_rate_limit RPC error:", rateLimitError.code || "unknown");
    return jsonResponse({
      error: "rate_limit_unavailable",
      message: "Rate limit service is temporarily unavailable. Please try again shortly."
    }, 503);
  }

  if (rateLimitResult && !rateLimitResult.allowed) {
    const retryAfter = rateLimitResult.retry_after_seconds || 60;
    return jsonResponse({
      error: "rate_limited",
      message: "Too many requests. Please wait a moment before trying again.",
      retryAfterSeconds: retryAfter,
      limitPerMinute: rateLimitResult.limit_per_minute ?? limitPerMinute,
      limitPerHour: rateLimitResult.limit_per_hour ?? limitPerHour,
    }, 429, {
      "Retry-After": String(retryAfter),
    });
  }

  // 7. Verify User Privacy Consent
  const { data: aiSettings, error: settingsError } = await supabaseAdmin
    .from("user_ai_settings")
    .select("cloud_consent_granted")
    .eq("user_id", user.id)
    .maybeSingle();

  if (settingsError || !aiSettings || !aiSettings.cloud_consent_granted) {
    return jsonResponse({
      error: "consent_required",
      message: "Cloud AI processing requires your explicit consent. Please enable cloud processing in Settings > AI & Writing."
    }, 403);
  }

  const creditsRequired = OPERATION_COSTS[operation];
  const requestId = crypto.randomUUID();

  // 8. Atomic Credit Reservation in Database
  const { data: reserveResult, error: reserveError } = await supabaseAdmin.rpc("reserve_ai_credits", {
    p_user_id: user.id,
    p_credits: creditsRequired,
    p_request_id: requestId,
    p_operation: operation,
    p_model: MODEL_NAME,
    p_idempotency_key: idempotencyKey || null,
  });

  if (reserveError) {
    console.error("reserve_ai_credits RPC error:", reserveError.code || "unknown");
    return jsonResponse({ error: "reservation_failed", message: "Failed to verify quota reservation" }, 500);
  }

  // Check quota reservation outcome
  if (!reserveResult || !reserveResult.success) {
    if (reserveResult?.reason === "quota_exceeded") {
      return jsonResponse({
        error: "quota_exceeded",
        message: "You have reached your monthly AI credit allowance.",
        availableCredits: reserveResult.available_credits ?? 0,
        requiredCredits: creditsRequired,
        periodEnd: reserveResult.period_end,
      }, 429);
    }
    return jsonResponse({ error: "reservation_rejected", message: "Unable to process quota request" }, 400);
  }

  // If this was an idempotent repeat request that succeeded earlier
  if (reserveResult.idempotent && reserveResult.status === "success") {
    return jsonResponse({
      success: true,
      idempotent: true,
      requestId: reserveResult.request_id,
      message: "Request already processed successfully",
    }, 200);
  }

  // 9. Build Task-Specific System Prompt & Options
  const { systemPrompt, temperature } = buildTaskPrompt(operation, context);

  // 10. Call AI Provider (OpenAI) with Server Secret and Timeout
  const startTime = Date.now();
  let providerResponse: Response;

  try {
    providerResponse = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${openaiApiKey}`,
      },
      body: JSON.stringify({
        model: MODEL_NAME,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: text },
        ],
        temperature: temperature,
      }),
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    });
  } catch (fetchErr: unknown) {
    const errMessage = fetchErr instanceof Error ? fetchErr.message : "Provider request timed out or network error";
    console.error("AI provider network failure:", errMessage);

    // Safe Refund on Provider Network Failure
    await supabaseAdmin.rpc("finalize_ai_credits", {
      p_user_id: user.id,
      p_request_id: requestId,
      p_success: false,
      p_latency_ms: Date.now() - startTime,
    });

    return jsonResponse({
      error: "provider_unavailable",
      message: "The AI service did not respond in time. Reserved credits have been refunded.",
    }, 504);
  }

  // 11. Handle Non-200 Provider Response
  if (!providerResponse.ok) {
    console.error(`AI provider HTTP error ${providerResponse.status}`);

    // Safe Refund on Provider Error
    await supabaseAdmin.rpc("finalize_ai_credits", {
      p_user_id: user.id,
      p_request_id: requestId,
      p_success: false,
      p_latency_ms: Date.now() - startTime,
    });

    return jsonResponse({
      error: "provider_error",
      message: "The AI provider encountered an error. Reserved credits have been refunded.",
    }, 502);
  }

  // 11. Parse and Validate Provider Result
  let providerData;
  try {
    providerData = await providerResponse.json();
  } catch {
    await supabaseAdmin.rpc("finalize_ai_credits", {
      p_user_id: user.id,
      p_request_id: requestId,
      p_success: false,
      p_latency_ms: Date.now() - startTime,
    });
    return jsonResponse({ error: "invalid_provider_response", message: "Failed to parse provider response" }, 502);
  }

  const choice = providerData.choices?.[0];
  const outputContent = choice?.message?.content?.trim();

  if (!outputContent) {
    await supabaseAdmin.rpc("finalize_ai_credits", {
      p_user_id: user.id,
      p_request_id: requestId,
      p_success: false,
      p_latency_ms: Date.now() - startTime,
    });
    return jsonResponse({ error: "empty_result", message: "The AI model returned an empty response" }, 502);
  }

  // 12. Finalize Credits & Operational Telemetry (Content Free)
  const latencyMs = Date.now() - startTime;
  const promptTokens = providerData.usage?.prompt_tokens ?? 0;
  const completionTokens = providerData.usage?.completion_tokens ?? 0;
  const estimatedCostUsd = (promptTokens * PRICE_PER_INPUT_TOKEN) + (completionTokens * PRICE_PER_OUTPUT_TOKEN);

  const { data: finalizeResult } = await supabaseAdmin.rpc("finalize_ai_credits", {
    p_user_id: user.id,
    p_request_id: requestId,
    p_success: true,
    p_prompt_tokens: promptTokens,
    p_completion_tokens: completionTokens,
    p_latency_ms: latencyMs,
    p_estimated_cost_usd: estimatedCostUsd,
  });

  // 13. Deliver Result to Client for Review
  return jsonResponse({
    success: true,
    operation: operation,
    result: outputContent,
    creditsDeducted: creditsRequired,
    availableCredits: finalizeResult?.available_credits ?? reserveResult.available_credits,
    periodEnd: reserveResult.period_end,
    requestId: requestId,
    telemetry: {
      latencyMs: latencyMs,
      promptTokens: promptTokens,
      completionTokens: completionTokens,
      model: MODEL_NAME,
    },
  }, 200);
});

// Helper: Response Formatter
function jsonResponse(data: Record<string, unknown>, status = 200, extraHeaders: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), {
    status: status,
    headers: {
      ...CORS_HEADERS,
      ...extraHeaders,
      "Content-Type": "application/json",
    },
  });
}

// Helper: Task-Specific Prompt Construction
function buildTaskPrompt(operation: string, context?: Record<string, unknown>): { systemPrompt: string; temperature: number } {
  const wordingMode = (context?.wordingMode as string) || "clearer";
  const preserveStyle = context?.preserveStyle !== false;

  let systemPrompt = "You are a personalized, privacy-conscious writing assistant. Follow the user's intent precisely.";
  let temperature = 0.3;

  switch (operation) {
    case "grammar":
      systemPrompt = "You are an expert copyeditor. Fix all spelling, grammar, punctuation, and typographical mistakes in the user's text. You MUST strictly preserve the author's original words, vocabulary, phrasing, and personal voice. Do NOT rewrite or rephrase. Output ONLY the corrected text without preamble, quotes, or markdown fences.";
      temperature = 0.2;
      break;

    case "refine":
      if (wordingMode === "grammar_only") {
        systemPrompt = "Fix spelling, grammar, and punctuation mistakes only. Do not alter phrasing or word choices. Output ONLY the corrected text.";
        temperature = 0.2;
      } else {
        systemPrompt = "You are a personal writing editor. Refine and polish the user's brain dump into clear, articulate, cohesive prose. You MUST preserve the author's unique personal voice, emotional tone, colloquialisms, and vocabulary. Fix awkward phrasing and improve flow while staying completely authentic to the user's voice. Output ONLY the refined text.";
        if (preserveStyle) {
          systemPrompt += " Maintain the author's personal rhythm, cadence, and idioms.";
        }
        temperature = 0.5;
      }
      break;

    case "summarize":
      systemPrompt = "Summarize the following note concisely. Format the response with a 1-2 sentence core concept followed by 3-5 bulleted key takeaways. Keep it actionable, clear, and direct. Output ONLY the summary text.";
      temperature = 0.3;
      break;

    case "expand":
      systemPrompt = "The user has provided a note or thought. Elucidate and expand upon the core idea by exploring logical next considerations, practical details, or related perspectives. Maintain the author's original tone and style. Do not use filler or corporate buzzwords. Output ONLY the expanded content.";
      temperature = 0.6;
      break;

    case "organize_dump":
      systemPrompt = "Analyze the provided brain dump text and organize it into structured items. Return ONLY a valid JSON object matching this schema: {\"summary\": \"Brief note overview\", \"tasks\": [{\"title\": \"Task title\", \"priority\": \"high\"|\"medium\"|\"low\", \"dueDate\": null}], \"ideas\": [\"Idea string\"], \"goals\": [{\"title\": \"Goal title\", \"category\": \"Personal\"|\"Career\"|\"Health\"}], \"habits\": [\"Habit name\"], \"notes\": \"Remaining context\"}. Do not fabricate deadlines. Return raw JSON only.";
      temperature = 0.2;
      break;

    case "goal_plan":
      systemPrompt = "Convert the user's goal statement into an actionable plan. Return ONLY a valid JSON object with the schema: {\"goalTitle\": \"Refined goal\", \"timeframe\": \"Estimated duration\", \"milestones\": [{\"title\": \"Milestone title\", \"targetDay\": 7, \"tasks\": [\"Actionable task 1\", \"Actionable task 2\"]}], \"pitfalls\": [\"Potential obstacle and mitigation\"]}. Return raw JSON only.";
      temperature = 0.3;
      break;

    case "insights":
      systemPrompt = "The user has provided deterministic progress metrics (streaks, completion rates, category distributions). Explain what these computed facts indicate about the user's recent consistency and suggest 1-2 small, practical next steps. Do NOT invent statistics or make overconfident psychological claims. Be encouraging, concise, and realistic. Output ONLY the brief insight explanation.";
      temperature = 0.3;
      break;
  }

  return { systemPrompt, temperature };
}
