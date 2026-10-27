const { test } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const AUDIENCE = "https://project.example.com/functions/v1/play-billing-webhook";
const SERVICE_ACCOUNT = "play-billing-push@example.iam.gserviceaccount.com";
const NOW_MS = Date.parse("2026-10-27T12:00:00Z");

const trusted = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const attacker = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const trustedJwk = publicJwk(trusted.publicKey, "trusted-key");

function publicJwk(publicKey, kid) {
  const jwk = publicKey.export({ format: "jwk" });
  return { kty: "RSA", n: jwk.n, e: jwk.e, kid, alg: "RS256", use: "sig" };
}

function signJwt(payload, privateKey, kid) {
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT", kid })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const data = `${header}.${body}`;
  const signature = crypto.sign("sha256", Buffer.from(data), {
    key: privateKey,
    padding: crypto.constants.RSA_PKCS1_PADDING,
  }).toString("base64url");
  return `${data}.${signature}`;
}

function validClaims(overrides = {}) {
  const nowSeconds = Math.floor(NOW_MS / 1000);
  return {
    iss: "https://accounts.google.com",
    aud: AUDIENCE,
    email: SERVICE_ACCOUNT,
    email_verified: true,
    iat: nowSeconds - 30,
    exp: nowSeconds + 3600,
    sub: "1234567890",
    ...overrides,
  };
}

async function loadSecurity() {
  return import("../supabase/functions/_shared/billing-security.mjs");
}

async function authorize(token, overrides = {}) {
  const { authorizePubSubPush } = await loadSecurity();
  return authorizePubSubPush({
    authorizationHeader: token == null ? null : `Bearer ${token}`,
    audience: AUDIENCE,
    serviceAccountEmail: SERVICE_ACCOUNT,
    nowMs: NOW_MS,
    keys: [trustedJwk],
    ...overrides,
  });
}

test("forged webhook rejected", async () => {
  const token = signJwt(validClaims(), attacker.privateKey, trustedJwk.kid);
  const result = await authorize(token);
  assert.equal(result.ok, false);
  assert.equal(result.status, 401);
  assert.equal(result.error, "unauthorized");
});

test("webhook auth fails closed when config env vars are absent", async () => {
  const token = signJwt(validClaims(), trusted.privateKey, trustedJwk.kid);
  const missingAudience = await authorize(token, { audience: undefined });
  const blankEmail = await authorize(token, { serviceAccountEmail: "  " });
  assert.equal(missingAudience.ok, false);
  assert.equal(missingAudience.status, 401);
  assert.equal(missingAudience.reason, "config_missing");
  assert.equal(blankEmail.ok, false);
  assert.equal(blankEmail.status, 401);
  assert.equal(blankEmail.reason, "config_missing");
});

test("signed pubsub token is accepted for Google issuers", async () => {
  const httpsIssuer = await authorize(signJwt(validClaims(), trusted.privateKey, trustedJwk.kid));
  const bareIssuer = await authorize(signJwt(
    validClaims({ iss: "accounts.google.com" }),
    trusted.privateKey,
    trustedJwk.kid,
  ));
  assert.equal(httpsIssuer.ok, true);
  assert.equal(bareIssuer.ok, true);
});

test("webhook rejects a signed token with the wrong audience, account, or expiry", async () => {
  const wrongAudience = await authorize(signJwt(
    validClaims({ aud: "https://evil.example/hook" }),
    trusted.privateKey,
    trustedJwk.kid,
  ));
  const wrongAccount = await authorize(signJwt(
    validClaims({ email: "other@example.iam.gserviceaccount.com" }),
    trusted.privateKey,
    trustedJwk.kid,
  ));
  const unverifiedEmail = await authorize(signJwt(
    validClaims({ email_verified: false }),
    trusted.privateKey,
    trustedJwk.kid,
  ));
  const expired = await authorize(signJwt(
    validClaims({ iat: Math.floor(NOW_MS / 1000) - 7200, exp: Math.floor(NOW_MS / 1000) - 3600 }),
    trusted.privateKey,
    trustedJwk.kid,
  ));
  const wrongIssuer = await authorize(signJwt(
    validClaims({ iss: "https://evil.example" }),
    trusted.privateKey,
    trustedJwk.kid,
  ));
  assert.equal(wrongAudience.status, 401);
  assert.equal(wrongAccount.status, 401);
  assert.equal(unverifiedEmail.status, 401);
  assert.equal(expired.status, 401);
  assert.equal(wrongIssuer.status, 401);
});

test("webhook rejects a missing bearer and an unsigned token", async () => {
  const missing = await authorize(null);
  const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT", kid: trustedJwk.kid })).toString("base64url");
  const body = Buffer.from(JSON.stringify(validClaims())).toString("base64url");
  const unsigned = await authorize(`${header}.${body}.sig`);
  assert.equal(missing.status, 401);
  assert.equal(missing.reason, "missing_token");
  assert.equal(unsigned.status, 401);
});

test("webhook auth fails closed when Google signing keys are unavailable", async () => {
  const { authorizePubSubPush, clearGoogleJwksCache } = await loadSecurity();
  clearGoogleJwksCache();
  const token = signJwt(validClaims(), trusted.privateKey, trustedJwk.kid);
  const result = await authorizePubSubPush({
    authorizationHeader: `Bearer ${token}`,
    audience: AUDIENCE,
    serviceAccountEmail: SERVICE_ACCOUNT,
    nowMs: NOW_MS,
    fetchImpl: async () => {
      throw new Error("network");
    },
  });
  assert.equal(result.ok, false);
  assert.equal(result.status, 401);
});

test("token replay to another user rejected", async () => {
  const { resolvePurchaseTokenClaim } = await loadSecurity();
  const result = resolvePurchaseTokenClaim("user-a", "user-b");
  assert.equal(result.action, "conflict");
  assert.equal(result.status, 409);
  assert.equal(result.error, "purchase_token_conflict");
});

test("same-user re-verify ok", async () => {
  const { resolvePurchaseTokenClaim } = await loadSecurity();
  const first = resolvePurchaseTokenClaim(null, "user-a");
  const again = resolvePurchaseTokenClaim("user-a", "user-a");
  assert.equal(first.action, "insert");
  assert.equal(again.action, "reverify");
  assert.equal(Object.hasOwn(again, "status"), false);
});

test("purchase token migration adds a unique constraint", () => {
  const migrationsDir = path.join("supabase", "migrations");
  const files = fs.readdirSync(migrationsDir).filter((name) => name.endsWith("_unique_billing_purchase_token.sql"));
  assert.equal(files.length, 1);
  const sql = fs.readFileSync(path.join(migrationsDir, files[0]), "utf8");
  assert.match(sql, /ADD CONSTRAINT billing_purchases_purchase_token_hash_key/);
  assert.match(sql, /UNIQUE \(purchase_token_hash\)/);
});

test("play billing handlers enforce webhook auth and purchase ownership", () => {
  const webhook = fs.readFileSync("supabase/functions/play-billing-webhook/index.ts", "utf8");
  const verify = fs.readFileSync("supabase/functions/verify-play-purchase/index.ts", "utf8");
  assert.match(webhook, /authorizePubSubPush\(/);
  assert.match(webhook, /PLAY_BILLING_PUBSUB_AUDIENCE/);
  assert.match(webhook, /PLAY_BILLING_PUBSUB_SERVICE_ACCOUNT_EMAIL/);
  assert.match(webhook, /resolvePurchaseTokenClaim\(/);
  assert.doesNotMatch(webhook, /RTDN_WEBHOOK_SECRET/);
  assert.match(verify, /resolvePurchaseTokenClaim\(/);
  assert.match(verify, /purchase_token_conflict/);
  assert.match(verify, /\b409\b/);
  assert.doesNotMatch(verify, /onConflict/);
});
