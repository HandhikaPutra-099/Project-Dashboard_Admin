import { DismissibleNotice } from "./dismissible-notice";

export async function ActionNotice({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const { error, success } = await searchParams;
  if (error) return <p className="notice notice-error" role="alert">{error}</p>;
  if (success) return <DismissibleNotice>{success}</DismissibleNotice>;
  return null;
}

export function StatusLabel({ status }: { status: string }) {
  const labels: Record<string, string> = {
    PENDING: "Menunggu",
    RESERVED: "Dipesan",
    REJECTED: "Ditolak",
    CANCELLED: "Dibatalkan",
    BORROWED: "Dipinjam",
    PARTIALLY_RETURNED: "Sebagian selesai",
    RETURNED: "Dikembalikan",
    LOST: "Kehilangan selesai",
  };
  return (
    <span className={`status-label status-${status.toLowerCase().replaceAll("_", "-")}`}>
      {labels[status] ?? status}
    </span>
  );
}

export function formatDate(date: string): string {
  const value = new Date(`${date}T12:00:00+07:00`);
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(value);
}
