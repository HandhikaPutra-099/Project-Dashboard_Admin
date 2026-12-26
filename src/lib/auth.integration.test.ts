import { createHmac, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { query, transaction } from "./db";
import { betterAuthRateLimitStorage } from "./rate-limit";

const databaseUrl = process.env.TEST_DATABASE_URL;
const integration = databaseUrl ? describe : describe.skip;
const baseURL = "https://localhost:3000";
const password = "Legacy-compatible-password-12";
let auth: typeof import("./auth").auth;
let adminId = "";
let inactiveAdminId = "";
let originalEnvironment: Record<string, string | undefined> = {};

integration("Better Auth Admin authentication", () => {
  beforeAll(async () => {
    originalEnvironment = {
      DATABASE_URL: process.env.DATABASE_URL,
      BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
      BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
      RATE_LIMIT_SECRET: process.env.RATE_LIMIT_SECRET,
      NODE_ENV: process.env.NODE_ENV,
      TEST: process.env.TEST,
    };
    process.env.DATABASE_URL = databaseUrl;
    process.env.BETTER_AUTH_URL = baseURL;
    process.env.BETTER_AUTH_SECRET = "test-only-better-auth-secret-32-bytes-minimum";
    process.env.RATE_LIMIT_SECRET = "test-only-rate-limit-secret-32-bytes-minimum";

    Reflect.set(process.env, "NODE_ENV", "production");
    process.env.TEST = "false";
    try {
      const [{ auth: configuredAuth }, { hashPassword: createHash }] = await Promise.all([
        import("./auth"),
        import("./password"),
      ]);
      auth = configuredAuth;
      adminId = randomUUID();
      inactiveAdminId = randomUUID();
      const passwordHash = await createHash(password);

      await transaction(async (client) => {
        for (const [id, email, deactivatedAt] of [
          [adminId, `${adminId}@test.invalid`, null],
          [inactiveAdminId, `${inactiveAdminId}@test.invalid`, new Date()],
        ] as const) {
          await client.query(
            `INSERT INTO users (
               id, email, password_hash, name, email_verified, deactivated_at
             ) VALUES ($1, $2, $3, 'Test Admin', TRUE, $4)`,
            [id, email, passwordHash, deactivatedAt],
          );
          await client.query(
            `INSERT INTO auth_accounts (id, account_id, provider_id, user_id, password)
             VALUES ($1, $2, 'credential', $3, $4)`,
            [randomUUID(), id, id, passwordHash],
          );
        }
      });
    } finally {
      if (originalEnvironment.NODE_ENV === undefined) Reflect.deleteProperty(process.env, "NODE_ENV");
      else Reflect.set(process.env, "NODE_ENV", originalEnvironment.NODE_ENV);
      if (originalEnvironment.TEST === undefined) delete process.env.TEST;
      else process.env.TEST = originalEnvironment.TEST;
    }
  });

  afterAll(async () => {
    if (adminId || inactiveAdminId) {
      await transaction(async (client) => {
        const ids = [adminId, inactiveAdminId].filter(Boolean);
        await client.query("DELETE FROM audit_logs WHERE actor_id = ANY($1::uuid[])", [ids]);
        await client.query("DELETE FROM auth_sessions WHERE user_id = ANY($1::uuid[])", [ids]);
        await client.query("DELETE FROM auth_accounts WHERE user_id = ANY($1::uuid[])", [ids]);
        await client.query("DELETE FROM users WHERE id = ANY($1::uuid[])", [ids]);
      });
    }

    for (const [key, value] of Object.entries(originalEnvironment)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it("authenticates legacy scrypt hashes and invalidates the session on logout", async () => {
    const response = await auth.handler(
      new Request(`${baseURL}/api/auth/sign-in/email`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: baseURL },
        body: JSON.stringify({ email: `${adminId}@test.invalid`, password }),
      }),
    );

    expect(response.status).toBe(200);
    const cookie = response.headers.get("set-cookie")?.split(";")[0];
    const setCookie = response.headers.get("set-cookie");
    if (!cookie || !setCookie) throw new Error("Better Auth did not set a session cookie.");
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/Secure/i);
    expect(setCookie).toMatch(/SameSite=Strict/i);
    const requestHeaders = new Headers({ cookie });
    expect((await auth.api.getSession({ headers: requestHeaders }))?.user.id).toBe(adminId);
    const loginAudit = await query(
      "SELECT 1 FROM audit_logs WHERE actor_id = $1 AND action = 'admin.login'",
      [adminId],
    );
    expect(loginAudit.rowCount).toBe(1);

    const logout = await auth.handler(
      new Request(`${baseURL}/api/auth/sign-out`, {
        method: "POST",
        headers: { cookie, "content-type": "application/json", origin: baseURL },
      }),
    );
    expect(logout.status).toBe(200);
    expect(await auth.api.getSession({ headers: requestHeaders })).toBeNull();
    const logoutAudit = await query(
      "SELECT 1 FROM audit_logs WHERE actor_id = $1 AND action = 'admin.logout'",
      [adminId],
    );
    expect(logoutAudit.rowCount).toBe(1);
  });

  it("rejects incorrect passwords without creating a session", async () => {
    const response = await auth.handler(
      new Request(`${baseURL}/api/auth/sign-in/email`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: baseURL },
        body: JSON.stringify({ email: `${adminId}@test.invalid`, password: "incorrect-password" }),
      }),
    );

    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(response.headers.get("set-cookie") ?? "").not.toContain("session_token=");
  });

  it("rejects sign-in requests from untrusted origins", async () => {
    const response = await auth.handler(
      new Request(`${baseURL}/api/auth/sign-in/email`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: "https://attacker.example" },
        body: JSON.stringify({ email: `${adminId}@test.invalid`, password }),
      }),
    );

    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(response.headers.get("set-cookie") ?? "").not.toContain("session_token=");
  });

  it("rejects public registration and sessions for deactivated Admins", async () => {
    const signUp = await auth.handler(
      new Request(`${baseURL}/api/auth/sign-up/email`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: baseURL },
        body: JSON.stringify({
          email: "public-signup@test.invalid",
          name: "Public User",
          password,
        }),
      }),
    );
    expect(signUp.status).toBeGreaterThanOrEqual(400);

    const signIn = await auth.handler(
      new Request(`${baseURL}/api/auth/sign-in/email`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: baseURL },
        body: JSON.stringify({ email: `${inactiveAdminId}@test.invalid`, password }),
      }),
    );
    expect(signIn.status).toBeGreaterThanOrEqual(400);
    expect(signIn.headers.get("set-cookie") ?? "").not.toContain("session_token=");
  });

  it("enforces the PostgreSQL auth rate limit atomically", async () => {
    const key = `integration:${randomUUID()}`;
    const results = await Promise.all(
      Array.from({ length: 6 }, () => betterAuthRateLimitStorage.consume(key, { window: 60, max: 3 })),
    );
    expect(results.filter((result) => result.allowed)).toHaveLength(3);
    expect(results.filter((result) => !result.allowed && result.retryAfter !== null)).toHaveLength(3);

    const secret = process.env.RATE_LIMIT_SECRET;
    if (!secret) throw new Error("RATE_LIMIT_SECRET is required for the integration test.");
    const keyHash = createHmac("sha256", secret).update(`better-auth:${key}`).digest("hex");
    await query("DELETE FROM rate_limit_buckets WHERE key_hash = $1", [keyHash]);
  });
});
