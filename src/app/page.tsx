import Link from "next/link";
import { randomUUID } from "node:crypto";
import { listRequestableInventory } from "@/lib/inventory";
import { RequestForm } from "./request-form";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const items = await listRequestableInventory();
  return (
    <main id="main-content" className="page-shell stack">
      <header className="stack">
        <p className="muted">UKM · Inventaris</p>
        <h1>Ajukan peminjaman barang</h1>
        <p className="muted">Isi formulir untuk mengajukan barang inventaris. Admin UKM akan meninjau pengajuan Anda.</p>
      </header>
      <RequestForm items={items} operationId={randomUUID()} />
      <footer>
        <Link href="/admin/login">Masuk sebagai Admin</Link>
      </footer>
    </main>
  );
}
