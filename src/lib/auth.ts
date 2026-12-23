import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { writeAudit } from "./audit";
import { getPool, query, transaction } from "./db";
import { hashPassword, verifyPassword } from "./password";
import { betterAuthRateLimitStorage } from "./rate-limit";

const secret = process.env.BETTER_AUTH_SECRET;
if (!secret || Buffer.byteLength(secret, "utf8") < 32) {
  throw new Error("BETTER_AUTH_SECRET must contain at least 32 bytes.");
}

const baseURL = process.env.BETTER_AUTH_URL;
if (!baseURL) throw new Error("BETTER_AUTH_URL is required.");
const authURL = new URL(baseURL);
if (process.env.NODE_ENV === "production" && authURL.protocol !== "https:") {
  throw new Error("BETTER_AUTH_URL must use HTTPS in production.");
}

export const auth = betterAuth({
  appName: "Inventaris UKM",
  baseURL,
  secret,
  trustedOrigins: [authURL.origin],
  database: getPool(),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 12,
    maxPasswordLength: 1024,
    password: {
      hash: hashPassword,
      verify: ({ hash, password }) => verifyPassword(password, hash),
    },
  },
  user: {
    modelName: "users",
    fields: {
      createdAt: "created_at",
      updatedAt: "updated_at",
      emailVerified: "email_verified",
    },
    additionalFields: {
      legacyPasswordHash: {
        type: "string",
        required: false,
        input: false,
        returned: false,
        fieldName: "password_hash",
      },
      deactivatedAt: {
        type: "date",
        required: false,
        input: false,
        returned: false,
        fieldName: "deactivated_at",
      },
    },
  },
  account: {
    modelName: "auth_accounts",
    fields: {
      createdAt: "created_at",
      updatedAt: "updated_at",
      providerId: "provider_id",
      accountId: "account_id",
      userId: "user_id",
      accessToken: "access_token",
      refreshToken: "refresh_token",
      idToken: "id_token",
      accessTokenExpiresAt: "access_token_expires_at",
      refreshTokenExpiresAt: "refresh_token_expires_at",
    },
  },
  session: {
    modelName: "auth_sessions",
    expiresIn: 8 * 60 * 60,
    disableSessionRefresh: true,
    cookieCache: { enabled: false },
    fields: {
      createdAt: "created_at",
      updatedAt: "updated_at",
      userId: "user_id",
      expiresAt: "expires_at",
      ipAddress: "ip_address",
      userAgent: "user_agent",
    },
  },
  verification: {
    modelName: "auth_verifications",
    fields: {
      createdAt: "created_at",
      updatedAt: "updated_at",
      expiresAt: "expires_at",
    },
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 15 * 60, max: 30 },
    },
    customStorage: betterAuthRateLimitStorage,
  },
  advanced: {
    useSecureCookies: process.env.NODE_ENV === "production",
    defaultCookieAttributes: {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    },
    ipAddress: { ipAddressHeaders: ["x-forwarded-for"] },
  },
  databaseHooks: {
    session: {
      create: {
        before: async (session) => {
          const user = await query(
            "SELECT 1 FROM users WHERE id = $1 AND deactivated_at IS NULL",
            [session.userId],
          );
          return user.rowCount ? undefined : false;
        },
        after: async (session) => {
          await transaction((client) =>
            writeAudit(client, {
              actorId: session.userId,
              action: "admin.login",
              entityType: "user",
              entityId: session.userId,
            }),
          );
        },
      },
      delete: {
        after: async (session) => {
          await transaction((client) =>
            writeAudit(client, {
              actorId: session.userId,
              action: "admin.logout",
              entityType: "user",
              entityId: session.userId,
            }),
          );
        },
      },
    },
  },
  plugins: [nextCookies()],
});

export type AdminUser = {
  id: string;
  email: string;
};

export async function getCurrentAdmin(): Promise<AdminUser | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;

  const result = await query<AdminUser>(
    `SELECT id, email
     FROM users
     WHERE id = $1 AND deactivated_at IS NULL`,
    [session.user.id],
  );
  return result.rows[0] ?? null;
}

export async function requireAdmin(): Promise<AdminUser> {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}
