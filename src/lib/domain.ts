import { BusinessError } from "./errors";

export type StockBuckets = {
  available: number;
  reserved: number;
  borrowed: number;
  damaged: number;
};

export function totalStock(stock: StockBuckets): number {
  return stock.available + stock.reserved + stock.borrowed + stock.damaged;
}

export function outstandingLoan(
  quantity: number,
  returnedGood: number,
  returnedDamaged: number,
  lost: number,
): number {
  const outstanding = quantity - returnedGood - returnedDamaged - lost;
  if (!Number.isSafeInteger(outstanding) || outstanding < 0) {
    throw new BusinessError("Jumlah yang diselesaikan tidak boleh melebihi jumlah pinjaman.");
  }
  return outstanding;
}

export function assertReturnQuantity(good: number, damaged: number, outstanding: number): void {
  if (
    !Number.isSafeInteger(good) ||
    !Number.isSafeInteger(damaged) ||
    good < 0 ||
    damaged < 0 ||
    good + damaged < 1 ||
    good + damaged > outstanding
  ) {
    throw new BusinessError("Jumlah pengembalian harus lebih dari nol dan tidak boleh melebihi sisa pinjaman.");
  }
}

export function normalizeCategory(value: string): { name: string; normalizedName: string } | null {
  const name = value.normalize("NFKC").trim().replace(/\s+/g, " ");
  if (!name) return null;
  return { name, normalizedName: name.toLocaleLowerCase("id-ID") };
}

export function isOverdue(endDate: string, localDate: string, outstanding: number): boolean {
  return outstanding > 0 && localDate > endDate;
}

export function assertStockBuckets(stock: StockBuckets): void {
  for (const [bucket, quantity] of Object.entries(stock)) {
    if (!Number.isSafeInteger(quantity) || quantity < 0) {
      throw new BusinessError(`Jumlah stok ${bucket} tidak valid.`);
    }
  }
}
