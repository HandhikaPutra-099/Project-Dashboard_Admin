import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { logoutAction } from "../logout-action";

export const dynamic = "force-dynamic";

export default async function SecureAdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const admin = await requireAdmin();

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <header>
          <Link className="brand-link" href="/admin">Inventaris UKM</Link>
        </header>
        <nav aria-label="Navigasi Admin" className="admin-nav">
          <Link href="/admin">Ringkasan</Link>
          <Link href="/admin/inventory">Inventaris</Link>
          <Link href="/admin/requests">Pengajuan</Link>
          <Link href="/admin/loans">Peminjaman</Link>
          <Link href="/admin/audit">Audit</Link>
        </nav>
        <footer className="admin-account">
          <span>{admin.email}</span>
          <form action={logoutAction}>
            <button className="button button-secondary" type="submit">Keluar</button>
          </form>
        </footer>
      </aside>
      <main id="main-content" className="admin-main">{children}</main>
    </div>
  );
}
