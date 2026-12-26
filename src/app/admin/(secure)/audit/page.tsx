import { listAuditLogs } from "@/lib/loans";
import { ActionSheet } from "../../action-sheet";

export default async function AuditPage() {
  const entries = await listAuditLogs();
  return (
    <div className="stack">
      <header className="page-heading">
        <div>
          <p className="muted">UKM · Administrasi</p>
          <h1>Audit aktivitas</h1>
          <p className="muted">Riwayat 200 tindakan terbaru. Data kontak pemohon tidak disalin ke audit.</p>
        </div>
      </header>
      <section className="surface stack">
        {entries.length === 0 ? (
          <p className="muted">Belum ada aktivitas yang tercatat.</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">Waktu</th>
                  <th scope="col">Pelaku</th>
                  <th scope="col">Tindakan</th>
                  <th scope="col">Entitas</th>
                  <th scope="col">Perubahan</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={String(entry.id)}>
                    <td data-label="Waktu">{new Intl.DateTimeFormat("id-ID", {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: "Asia/Jakarta",
                    }).format(new Date(String(entry.created_at)))}</td>
                    <td data-label="Pelaku">{String(entry.actor_email ?? "Pemohon publik / sistem")}</td>
                    <td data-label="Tindakan">{String(entry.action)}</td>
                    <td data-label="Entitas">{String(entry.entity_type)} · {String(entry.entity_id)}</td>
                    <td data-label="Perubahan">
                      <ActionSheet trigger="Lihat perubahan" title={`Perubahan ${String(entry.action)}`}>
                        <pre className="audit-json">{JSON.stringify({
                          before: entry.before,
                          after: entry.after,
                        }, null, 2)}</pre>
                      </ActionSheet>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
