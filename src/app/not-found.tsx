import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main-content" className="page-shell stack">
      <header className="stack">
        <h1>Halaman tidak ditemukan</h1>
        <p className="muted">Alamat yang dibuka tidak tersedia.</p>
      </header>
      <Link className="button button-primary" href="/">Kembali ke formulir peminjaman</Link>
    </main>
  );
}
