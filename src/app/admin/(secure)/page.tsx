import Link from "next/link";
import { getDashboardSummary, getMonthlyHandoverTrend, listAuditLogs } from "@/lib/loans";
import { listInventory } from "@/lib/inventory";
import { AdminPageHeading } from "../admin-page-heading";
import { HandoverTrendChart, StockDistributionChart } from "../dashboard-charts";
import { DashboardMetrics } from "../dashboard-metrics";

const activityLabels: Record<string, string> = {
  "admin.login": "Admin masuk",
  "admin.logout": "Admin keluar",
  "inventory.created": "Barang ditambahkan",
  "inventory.archived": "Barang diarsipkan",
  "request.submitted": "Pengajuan diterima",
  "request.approved": "Pengajuan disetujui",
  "request.rejected": "Pengajuan ditolak",
  "reservation.edited": "Reservasi diubah",
  "reservation.cancelled": "Reservasi dibatalkan",
  "loan.handed_over": "Barang diserahkan",
  "loan.returned": "Pengembalian dicatat",
  "loan.loss_written_off": "Kehilangan dicatat",
};

function formatActivityDate(value: unknown): string {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(String(value)));
}

export default async function AdminDashboardPage() {
  const [summary, inventory, activities, handovers] = await Promise.all([
    getDashboardSummary(),
    listInventory(),
    listAuditLogs(),
    getMonthlyHandoverTrend(),
  ]);
  const stock = inventory.reduce(
    (total, item) => ({
      physical: total.physical + item.total,
      available: total.available + item.available,
      reserved: total.reserved + item.reserved,
      borrowed: total.borrowed + item.borrowed,
      damaged: total.damaged + item.damaged,
    }),
    { physical: 0, available: 0, reserved: 0, borrowed: 0, damaged: 0 },
  );
  const metrics = [
    { label: "Total unit fisik", value: stock.physical, note: `${summary.items} jenis barang`, href: "/admin/inventory" },
    {
      label: "Tersedia",
      value: stock.available,
      note: "siap diajukan",
      href: "/admin/inventory",
      priority: summary.pending === 0 && summary.overdue === 0,
    },
    { label: "Pengajuan menunggu", value: summary.pending, note: "perlu ditinjau", href: "/admin/requests", priority: summary.pending > 0 },
    { label: "Unit dipesan", value: stock.reserved, note: "belum diserahkan", href: "/admin/requests" },
    { label: "Unit dipinjam", value: stock.borrowed, note: "belum kembali atau write-off", href: "/admin/loans" },
    { label: "Peminjaman terlambat", value: summary.overdue, note: "perlu ditindaklanjuti", href: "/admin/loans", warning: summary.overdue > 0 },
  ];

  return (
    <div className="stack dashboard-page">
      <AdminPageHeading
        eyebrow="Inventaris UKM"
        title="Dashboard"
        description="Pantau stok dan dahulukan pengajuan atau pengembalian yang perlu ditangani."
      />

      <DashboardMetrics metrics={metrics} />

      <div className="dashboard-sections">
        <section className="surface stack dashboard-activity" aria-labelledby="activity-heading">
          <div className="section-heading">
            <div>
              <h2 id="activity-heading">Aktivitas terbaru</h2>
              <p className="muted">Catatan aktual dari audit Admin.</p>
            </div>
            <Link href="/admin/audit">Lihat audit</Link>
          </div>
          {activities.length === 0 ? (
            <p className="muted">Belum ada aktivitas. Tindakan Admin akan tercatat di sini.</p>
          ) : (
            <ul className="dashboard-activity-list">
              {activities.slice(0, 5).map((activity) => {
                const action = String(activity.action);
                const label = activityLabels[action] ?? action.split(".").join(" ");
                return (
                  <li className="dashboard-activity-item" key={String(activity.id)}>
                    <div>
                      <strong>{label}</strong>
                      <span className="table-subtext">
                        {String(activity.actor_email ?? "Pemohon publik / sistem")} · {String(activity.entity_type)}
                      </span>
                    </div>
                    <time dateTime={new Date(String(activity.created_at)).toISOString()}>
                      {formatActivityDate(activity.created_at)}
                    </time>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div className="dashboard-side-stack">
          <StockDistributionChart totals={stock} />
          <HandoverTrendChart months={handovers} />
          <section className="surface stack dashboard-quick-actions" aria-labelledby="actions-heading">
            <div>
              <h2 id="actions-heading">Akses cepat</h2>
              <p className="muted">Lanjutkan pekerjaan operasional.</p>
            </div>
            <div className="dashboard-action-list">
              <Link className="button button-primary" href="/admin/requests">Tinjau pengajuan</Link>
              <Link className="button button-secondary" href="/admin/loans">Catat pengembalian</Link>
              <Link className="button button-secondary" href="/admin/inventory">Kelola inventaris</Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
