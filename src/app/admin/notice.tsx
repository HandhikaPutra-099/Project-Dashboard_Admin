export async function ActionNotice({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const { error, success } = await searchParams;
  if (error) return <p className="notice notice-error" role="alert">{error}</p>;
  if (success) return <p className="notice notice-success" role="status">{success}</p>;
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
  const warning = status === "LOST";
  return (
    <span className={warning ? "status-label status-warning" : "status-label"}>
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
