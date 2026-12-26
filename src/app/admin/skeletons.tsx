export function AdminPageSkeleton({
  title,
  columns = 5,
  dashboard = false,
}: {
  title: string;
  columns?: 5 | 6 | 7;
  dashboard?: boolean;
}) {
  return (
    <div className="stack" role="status" aria-label={`Memuat ${title}`}>
      <span className="sr-only">Memuat {title}...</span>
      <header className="skeleton-heading" aria-hidden="true">
        <span className="skeleton-block skeleton-eyebrow" />
        <span className="skeleton-block skeleton-title" />
        <span className="skeleton-block skeleton-description" />
      </header>
      {dashboard && (
        <div className="skeleton-summary" aria-hidden="true">
          {Array.from({ length: 6 }, (_, index) => <span className="skeleton-block" key={index} />)}
        </div>
      )}
      <section className="surface skeleton-surface" aria-hidden="true">
        <span className="skeleton-block skeleton-section-title" />
        {dashboard ? (
          <div className="skeleton-dashboard-actions">
            {Array.from({ length: 3 }, (_, index) => <span className="skeleton-block" key={index} />)}
          </div>
        ) : (
          <div className="skeleton-table">
            {Array.from({ length: 5 }, (_, row) => (
              <div className={`skeleton-row skeleton-columns-${columns}`} key={row}>
                {Array.from({ length: columns }, (_, cell) => (
                  <span className="skeleton-block" key={cell} />
                ))}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
