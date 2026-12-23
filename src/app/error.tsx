"use client";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main id="main-content" className="admin-error stack" role="alert">
      <h1>Halaman tidak dapat dimuat</h1>
      <p className="muted">Data mungkin sedang tidak tersedia. Coba muat ulang halaman.</p>
      <button className="button button-primary" type="button" onClick={reset}>Coba lagi</button>
    </main>
  );
}
