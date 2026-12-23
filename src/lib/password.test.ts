import { describe, expect, it } from "vitest";
import { hashPassword, validPassword, verifyPassword } from "./password";

describe("Admin password handling", () => {
  it("hashes passwords and verifies only the matching value", async () => {
    const hash = await hashPassword("Correct Horse Battery Staple 8");
    await expect(verifyPassword("Correct Horse Battery Staple 8", hash)).resolves.toBe(true);
    await expect(verifyPassword("another password", hash)).resolves.toBe(false);
  });

  it("enforces the operator password length policy", () => {
    expect(validPassword("short")).toBe(false);
    expect(validPassword("valid-length-password")).toBe(true);
  });
});
