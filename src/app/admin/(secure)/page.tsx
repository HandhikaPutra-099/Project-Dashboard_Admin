import Link from "next/link";
import { getDashboardSummary } from "@/lib/loans";

export default async function AdminDashboardPage() {
  const summary = await getDashboardSummary();
  return (
    <div className="stack">
      <header className="page-heading">
        <div>
          <p className="muted">UKM · Inventaris</p>
          <h1>Ringkasan</h1>
          <p className="muted">Prioritaskan pengajuan baru dan peminjaman yang terlambat.</p>
        </div>
      </header>
      <section className="summary-grid" aria-label="Ringkasan operasional">
        <Link className="summary-card" href="/admin/requests">
          <span>Pengajuan menunggu</span>
          <strong>{summary.pending}</strong>
        </Link>
        <Link className="summary-card" href="/admin/requests">
          <span>Reservasi aktif</span>
          <strong>{summary.reserved}</strong>
        </Link>
        <Link className="summary-card" href="/admin/loans">
          <span>Peminjaman aktif</span>
          <strong>{summary.borrowed}</strong>
        </Link>
        <Link className={summary.overdue > 0 ? "summary-card summary-warning" : "summary-card"} href="/admin/loans">
          <span>Terlambat</span>
          <strong>{summary.overdue}</strong>
        </Link>
      </section>
      <section className="surface stack" aria-labelledby="next-actions">
        <h2 id="next-actions">Tindakan operasional</h2>
        <div className="quick-links">
          <Link className="button button-primary" href="/admin/requests">Tinjau pengajuan</Link>
          <Link className="button button-secondary" href="/admin/loans">Catat pengembalian</Link>
          <Link className="button button-secondary" href="/admin/inventory">Kelola inventaris ({summary.items})</Link>
        </div>
      </section>
    </div>
  );
}
