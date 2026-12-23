import { z } from "zod";

const dateOnly = z.iso.date();

export const requestSchema = z
  .object({
    operationId: z.string().uuid(),
    requesterName: z.string().trim().min(1).max(120),
    requesterContact: z
      .string()
      .trim()
      .min(5)
      .max(254)
      .refine((value) => {
        if (value.includes("@")) return z.email().safeParse(value).success;
        const digits = value.replace(/\D/g, "");
        return /^\+?[0-9][0-9\s()-]{6,19}$/.test(value) && digits.length >= 8;
      }, "Masukkan email atau nomor telepon yang valid."),
    itemId: z.string().uuid(),
    quantity: z.coerce.number().int().min(1).max(10_000),
    startDate: dateOnly,
    endDate: dateOnly,
    purpose: z.string().trim().max(500).optional().or(z.literal("")),
    website: z.string().max(200).optional(),
  })
  .refine((value) => value.startDate <= value.endDate, {
    path: ["endDate"],
    message: "Tanggal selesai tidak boleh sebelum tanggal mulai.",
  });

export const inventoryCreateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  category: z.string().trim().max(80).optional().or(z.literal("")),
  initialQuantity: z.coerce.number().int().min(0).max(100_000),
});

export const stockAdjustmentSchema = z.object({
  itemId: z.string().uuid(),
  action: z.enum([
    "RECEIVE",
    "COUNT_ADD",
    "COUNT_REMOVE",
    "MARK_DAMAGED",
    "REPAIR",
    "WRITE_OFF_AVAILABLE",
    "WRITE_OFF_DAMAGED",
  ]),
  quantity: z.coerce.number().int().min(1).max(100_000),
  reason: z.string().trim().min(5).max(500),
});

export const reservationEditSchema = z
  .object({
    loanId: z.string().uuid(),
    quantity: z.coerce.number().int().min(1).max(10_000),
    startDate: dateOnly,
    endDate: dateOnly,
    reason: z.string().trim().min(5).max(500),
  })
  .refine((value) => value.startDate <= value.endDate, {
    path: ["endDate"],
    message: "Tanggal selesai tidak boleh sebelum tanggal mulai.",
  });

export const returnSchema = z.object({
  loanId: z.string().uuid(),
  operationId: z.string().uuid(),
  goodQuantity: z.coerce.number().int().min(0).max(10_000),
  damagedQuantity: z.coerce.number().int().min(0).max(10_000),
  reason: z.string().trim().max(500).optional().or(z.literal("")),
});

export const reasonSchema = z.object({
  loanId: z.string().uuid(),
  reason: z.string().trim().min(5).max(500),
});

export const lossSchema = reasonSchema.extend({
  operationId: z.string().uuid(),
  quantity: z.coerce.number().int().min(1).max(10_000),
});

export const adminReasonSchema = z.object({
  id: z.string().uuid(),
  reason: z.string().trim().min(5).max(500),
});
