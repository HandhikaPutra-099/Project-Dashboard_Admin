import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { loadEnvConfig } from "@next/env";
import { hashPassword, validPassword } from "../src/lib/password";
import { transaction } from "../src/lib/db";

loadEnvConfig(process.cwd());

function readHidden(prompt: string): Promise<string> {
  if (!stdin.isTTY) throw new Error("Run this command from an interactive terminal.");

  stdout.write(prompt);
  stdin.setRawMode(true);
  stdin.resume();

  return new Promise((resolve, reject) => {
    let value = "";
    const finish = (error?: Error) => {
      stdin.off("data", onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write("\n");
      if (error) reject(error);
      else resolve(value);
    };

    const onData = (chunk: Buffer) => {
      for (const character of chunk.toString("utf8")) {
        if (character === "\u0003") {
          finish(new Error("Operation cancelled."));
          return;
        }
        if (character === "\r" || character === "\n") {
          finish();
          return;
        }
        if (character === "\u0008" || character === "\u007f") {
          value = value.slice(0, -1);
          continue;
        }
        if (character >= " ") value += character;
      }
    };

    stdin.on("data", onData);
  });
}

async function main(): Promise<void> {
  const action = process.argv[2];
  if (action !== "create" && action !== "reset") {
    throw new Error("Use npm run admin:create or npm run admin:reset.");
  }

  const prompt = createInterface({ input: stdin, output: stdout });
  let email: string;
  try {
    email = (await prompt.question("Admin email: ")).trim().toLowerCase();
  } finally {
    prompt.close();
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw new Error("Enter a valid Admin email address.");
  }

  const password = await readHidden("New password (minimum 12 characters): ");
  if (!validPassword(password)) throw new Error("Password does not meet the length policy.");
  const confirmation = await readHidden("Confirm new password: ");
  if (password !== confirmation) throw new Error("Passwords do not match.");
  const passwordHash = await hashPassword(password);

  await transaction(async (client) => {
    const user = await client.query<{ id: string }>(
      "SELECT id FROM users WHERE lower(email) = $1 FOR UPDATE",
      [email],
    );

    if (action === "create" && user.rowCount) {
      throw new Error("An account with that email already exists.");
    }
    if (action === "reset" && !user.rowCount) {
      throw new Error("No Admin account exists for that email.");
    }

    const id = user.rows[0]?.id ?? randomUUID();
    if (action === "create") {
      await client.query(
        `INSERT INTO users (id, email, password_hash, name, email_verified)
         VALUES ($1, $2, $3, 'Admin', TRUE)`,
        [id, email, passwordHash],
      );
      await client.query(
        `INSERT INTO auth_accounts (id, account_id, provider_id, user_id, password)
         VALUES ($1, $2, 'credential', $3, $4)`,
        [randomUUID(), id, id, passwordHash],
      );
    } else {
      await client.query(
        `UPDATE users
         SET password_hash = $1, session_version = session_version + 1,
             deactivated_at = NULL, updated_at = now()
         WHERE id = $2`,
        [passwordHash, id],
      );
      const account = await client.query(
        `UPDATE auth_accounts
         SET password = $1, updated_at = now()
         WHERE user_id = $2 AND provider_id = 'credential' AND account_id = $2`,
        [passwordHash, id],
      );
      if (account.rowCount !== 1) {
        throw new Error("The Better Auth account is missing; apply the authentication migration first.");
      }
      await client.query("DELETE FROM auth_sessions WHERE user_id = $1", [id]);
    }

    await client.query(
      `INSERT INTO audit_logs (id, action, entity_type, entity_id, after)
       VALUES ($1, $2, 'user', $3, jsonb_build_object('source', 'operator-cli'))`,
      [randomUUID(), `admin.${action}`, id],
    );
  });

  console.info(action === "create" ? "Admin account created." : "Admin password reset.");
}

main()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Unknown operator error.";
    console.error(message);
    process.exitCode = 1;
  });
