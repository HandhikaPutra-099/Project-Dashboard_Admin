"use server";

import { createPublicRequest } from "@/lib/loans";
import { consumeRateLimit } from "@/lib/rate-limit";
import { getRequestAddress } from "@/lib/request-context";
import { requestSchema } from "@/lib/validation";
import { BusinessError } from "@/lib/errors";

export type RequestFormState = {
  error?: string;
  reference?: string;
};

export async function submitRequestAction(
  _previousState: RequestFormState,
  formData: FormData,
): Promise<RequestFormState> {
  const parsed = requestSchema.safeParse({
    operationId: formData.get("operationId"),
    requesterName: formData.get("requesterName"),
    requesterContact: formData.get("requesterContact"),
    itemId: formData.get("itemId"),
    quantity: formData.get("quantity"),
    startDate: formData.get("startDate"),
    endDate: formData.get("endDate"),
    purpose: formData.get("purpose"),
    website: formData.get("website"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Periksa kembali data pengajuan." };
  if (parsed.data.website) return { error: "Pengajuan tidak dapat diproses." };

  try {
    const address = await getRequestAddress();
    if (!(await consumeRateLimit("public-request", address, 5, 15 * 60))) {
      return { error: "Terlalu banyak pengajuan dari jaringan ini. Coba lagi dalam 15 menit." };
    }
    const reference = await createPublicRequest(parsed.data);
    return { reference };
  } catch (error) {
    if (error instanceof BusinessError) return { error: error.message };
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? String(error.code)
        : "unknown";
    console.error("Public request submission failed.", { code });
    return { error: "Pengajuan belum dapat disimpan. Coba lagi nanti." };
  }
}
