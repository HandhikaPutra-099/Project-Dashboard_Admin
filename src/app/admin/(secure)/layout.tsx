import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { logoutAction } from "../logout-action";
import { AdminSidebarNavigation, MobileAdminNavigation } from "../mobile-admin-navigation";
import { PageMotion } from "../page-motion";
import { PullToRefresh } from "../pull-to-refresh";

export const dynamic = "force-dynamic";

export default async function SecureAdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const admin = await requireAdmin();

  return (
    <div className="admin-shell">
      <header className="admin-mobile-header">
        <Link className="brand-link" href="/admin">Inventaris UKM</Link>
        <span>{admin.email}</span>
      </header>
      <aside className="admin-sidebar">
        <header>
          <Link className="brand-link" href="/admin">Inventaris UKM</Link>
        </header>
        <AdminSidebarNavigation />
        <footer className="admin-account">
          <span>{admin.email}</span>
          <form action={logoutAction}>
            <button className="button button-secondary" type="submit">Keluar</button>
          </form>
        </footer>
      </aside>
      <main id="main-content" className="admin-main">
        <PageMotion>
          <PullToRefresh>{children}</PullToRefresh>
        </PageMotion>
      </main>
      <MobileAdminNavigation>
        <form action={logoutAction}>
          <button className="button button-secondary" type="submit">Keluar</button>
        </form>
      </MobileAdminNavigation>
    </div>
  );
}
