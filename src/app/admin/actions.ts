"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { BusinessError } from "@/lib/errors";
import {
  adjustInventory,
  archiveInventoryItem,
  createInventoryItem,
} from "@/lib/inventory";
import {
  approveRequest,
  cancelReservation,
  editReservation,
  handOverRequest,
  recordReturn,
  rejectRequest,
  writeOffLoan,
} from "@/lib/loans";
import {
  inventoryCreateSchema,
  lossSchema,
  reasonSchema,
  reservationEditSchema,
  returnSchema,
  stockAdjustmentSchema,
} from "@/lib/validation";
import { z } from "zod";

function formValues(formData: FormData, keys: string[]): Record<string, FormDataEntryValue | null> {
  return Object.fromEntries(keys.map((key) => [key, formData.get(key)]));
}

function logCode(error: unknown): string {
  return typeof error === "object" && error !== null && "code" in error
    ? String(error.code)
    : "unknown";
}

async function mutate(
  path: string,
  label: string,
  work: (actorId: string) => Promise<void>,
): Promise<never> {
  const admin = await requireAdmin();
  let errorMessage: string | null = null;
  try {
    await work(admin.id);
  } catch (error) {
    if (error instanceof BusinessError) {
      errorMessage = error.message;
    } else {
      console.error("Admin operation failed.", { action: label, code: logCode(error) });
      errorMessage = "Tindakan belum dapat disimpan. Muat ulang halaman dan coba lagi.";
    }
  }

  if (errorMessage) redirect(`${path}?error=${encodeURIComponent(errorMessage)}`);
  for (const route of [path, "/admin"]) revalidatePath(route);
  redirect(`${path}?success=${encodeURIComponent(label)}`);
}

export async function createInventoryAction(formData: FormData): Promise<never> {
  const parsed = inventoryCreateSchema.safeParse(formValues(formData, [
    "name",
    "description",
    "category",
    "initialQuantity",
  ]));
  if (!parsed.success) redirect("/admin/inventory?error=Periksa%20data%20barang.");
  return mutate("/admin/inventory", "Barang dibuat.", async (actorId) => {
    await createInventoryItem(actorId, parsed.data);
  });
}

export async function adjustInventoryAction(formData: FormData): Promise<never> {
  const parsed = stockAdjustmentSchema.safeParse(formValues(formData, [
    "itemId",
    "action",
    "quantity",
    "reason",
  ]));
  if (!parsed.success) redirect("/admin/inventory?error=Periksa%20data%20penyesuaian.");
  return mutate("/admin/inventory", "Stok diperbarui.", (actorId) => adjustInventory(actorId, parsed.data));
}

export async function archiveInventoryAction(formData: FormData): Promise<never> {
  const parsed = z.object({ id: z.string().uuid() }).safeParse(formValues(formData, ["id"]));
  if (!parsed.success) redirect("/admin/inventory?error=Barang%20tidak%20valid.");
  return mutate("/admin/inventory", "Barang diarsipkan.", (actorId) =>
    archiveInventoryItem(actorId, parsed.data.id),
  );
}

export async function approveRequestAction(formData: FormData): Promise<never> {
  const parsed = z.string().uuid().safeParse(formData.get("loanId"));
  if (!parsed.success) redirect("/admin/requests?error=Pengajuan%20tidak%20valid.");
  return mutate("/admin/requests", "Pengajuan disetujui.", (actorId) => approveRequest(actorId, parsed.data));
}

export async function rejectRequestAction(formData: FormData): Promise<never> {
  const parsed = reasonSchema.safeParse(formValues(formData, ["loanId", "reason"]));
  if (!parsed.success) redirect("/admin/requests?error=Alasan%20penolakan%20wajib%20diisi.");
  return mutate("/admin/requests", "Pengajuan ditolak.", (actorId) =>
    rejectRequest(actorId, parsed.data.loanId, parsed.data.reason),
  );
}

export async function editReservationAction(formData: FormData): Promise<never> {
  const parsed = reservationEditSchema.safeParse(formValues(formData, [
    "loanId",
    "quantity",
    "startDate",
    "endDate",
    "reason",
  ]));
  if (!parsed.success) redirect("/admin/requests?error=Periksa%20jumlah%20dan%20tanggal%20reservasi.");
  return mutate("/admin/requests", "Reservasi diperbarui.", (actorId) => editReservation(actorId, parsed.data));
}

export async function cancelReservationAction(formData: FormData): Promise<never> {
  const parsed = reasonSchema.safeParse(formValues(formData, ["loanId", "reason"]));
  if (!parsed.success) redirect("/admin/requests?error=Alasan%20pembatalan%20wajib%20diisi.");
  return mutate("/admin/requests", "Reservasi dibatalkan.", (actorId) =>
    cancelReservation(actorId, parsed.data.loanId, parsed.data.reason),
  );
}

export async function handOverAction(formData: FormData): Promise<never> {
  const parsed = z.string().uuid().safeParse(formData.get("loanId"));
  if (!parsed.success) redirect("/admin/requests?error=Pengajuan%20tidak%20valid.");
  return mutate("/admin/requests", "Barang diserahkan.", (actorId) => handOverRequest(actorId, parsed.data));
}

export async function recordReturnAction(formData: FormData): Promise<never> {
  const parsed = returnSchema.safeParse(formValues(formData, [
    "loanId",
    "operationId",
    "goodQuantity",
    "damagedQuantity",
    "reason",
  ]));
  if (!parsed.success) redirect("/admin/loans?error=Periksa%20jumlah%20pengembalian.");
  return mutate("/admin/loans", "Pengembalian dicatat.", (actorId) => recordReturn(actorId, parsed.data));
}

export async function writeOffAction(formData: FormData): Promise<never> {
  const parsed = lossSchema.safeParse(formValues(formData, [
    "loanId",
    "operationId",
    "quantity",
    "reason",
  ]));
  if (!parsed.success) redirect("/admin/loans?error=Periksa%20jumlah%20dan%20alasan%20kehilangan.");
  return mutate("/admin/loans", "Barang hilang dihapus dari stok.", (actorId) => writeOffLoan(actorId, parsed.data));
}
