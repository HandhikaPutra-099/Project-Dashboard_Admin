export default function Loading() {
  return (
    <main id="main-content" className="page-shell stack" role="status" aria-label="Memuat formulir pengajuan">
      <span className="sr-only">Memuat daftar barang yang dapat diajukan...</span>
      <header className="skeleton-heading" aria-hidden="true">
        <span className="skeleton-block skeleton-eyebrow" />
        <span className="skeleton-block skeleton-title" />
        <span className="skeleton-block skeleton-description" />
      </header>
      <section className="surface skeleton-surface" aria-hidden="true">
        <span className="skeleton-block skeleton-section-title" />
        {Array.from({ length: 6 }, (_, index) => (
          <span className="skeleton-block skeleton-form-field" key={index} />
        ))}
        <span className="skeleton-block skeleton-button" />
      </section>
    </main>
  );
}
