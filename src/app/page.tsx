import Link from "next/link";
import { randomUUID } from "node:crypto";
import { listRequestableInventory } from "@/lib/inventory";
import { PageMotion } from "./admin/page-motion";
import { RequestForm } from "./request-form";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const items = await listRequestableInventory();
  return (
    <main id="main-content" className="public-page">
      <PageMotion>
      <div className="public-page-content">
        <header className="public-topbar">
          <Link className="public-brand" href="/">Inventaris UKM</Link>
          <Link className="public-admin-link" href="/admin/login">Masuk sebagai Admin</Link>
        </header>
        <nav className="public-breadcrumb" aria-label="Breadcrumb">
          <ol>
            <li aria-current="page">Formulir publik</li>
          </ol>
        </nav>
        <header className="public-heading">
          <h1>Ajukan peminjaman barang</h1>
          <p>Isi formulir untuk mengajukan barang inventaris. Admin UKM akan meninjau pengajuan Anda.</p>
        </header>
        <RequestForm items={items} operationId={randomUUID()} />
        <footer className="public-footer">
          <span>Inventaris UKM</span>
          <span>Tanggal pengembalian dihitung inklusif.</span>
        </footer>
      </div>
      </PageMotion>
    </main>
  );
}
