import { describe, expect, it } from "vitest";
import {
  assertReturnQuantity,
  assertStockBuckets,
  isOverdue,
  normalizeCategory,
  outstandingLoan,
  totalStock,
} from "./domain";

describe("inventory domain calculations", () => {
  it("derives physical total from all stock buckets", () => {
    expect(totalStock({ available: 2, reserved: 1, borrowed: 3, damaged: 4 })).toBe(10);
  });

  it("does not mark a loan overdue on its inclusive end date", () => {
    expect(isOverdue("2026-12-23", "2026-12-23", 1)).toBe(false);
    expect(isOverdue("2026-12-23", "2026-12-24", 1)).toBe(true);
    expect(isOverdue("2026-12-23", "2026-12-24", 0)).toBe(false);
  });

  it("normalizes category spacing, Unicode form, and case", () => {
    expect(normalizeCategory("  Kabel   USB  ")?.normalizedName).toBe("kabel usb");
    expect(normalizeCategory("   ")).toBeNull();
  });

  it("rejects returns and losses beyond the handed-over quantity", () => {
    expect(outstandingLoan(5, 2, 1, 1)).toBe(1);
    expect(() => outstandingLoan(2, 2, 1, 0)).toThrow();
    expect(() => assertReturnQuantity(2, 0, 1)).toThrow();
    expect(() => assertStockBuckets({ available: -1, reserved: 0, borrowed: 0, damaged: 0 })).toThrow();
  });
});
