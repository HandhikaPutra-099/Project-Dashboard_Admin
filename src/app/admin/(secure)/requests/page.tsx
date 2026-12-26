import { listRequests } from "@/lib/loans";
import { ActionSheet } from "../../action-sheet";
import { ActionNotice, formatDate, StatusLabel } from "../../notice";
import { ConfirmSubmit } from "../../confirm-submit";
import {
  approveRequestAction,
  cancelReservationAction,
  editReservationAction,
  handOverAction,
  rejectRequestAction,
} from "../../actions";

export default async function RequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const requests = await listRequests();
  return (
    <div className="stack">
      <header className="page-heading">
        <div>
          <p className="muted">UKM · Peminjaman</p>
          <h1>Pengajuan</h1>
          <p className="muted">Tinjau pengajuan, pesan stok, dan catat penyerahan secara terpisah.</p>
        </div>
      </header>
      <ActionNotice searchParams={searchParams} />
      <section className="surface stack" aria-labelledby="requests-heading">
        <div>
          <h2 id="requests-heading">Daftar pengajuan</h2>
          <p className="muted">Menampilkan hingga 250 pengajuan terbaru.</p>
        </div>
        {requests.length === 0 ? (
          <p className="muted">Belum ada pengajuan. Pengajuan baru dari form publik akan muncul di sini.</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">Pemohon</th>
                  <th scope="col">Barang</th>
                  <th scope="col">Jumlah</th>
                  <th scope="col">Periode</th>
                  <th scope="col">Status</th>
                  <th scope="col">Tindakan</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((request) => (
                  <tr key={request.id}>
                    <th scope="row">
                      <strong>{request.requester_name ?? "Data pemohon dianonimkan"}</strong>
                      <span className="table-subtext">{request.requester_contact ?? request.reference_number}</span>
                      {request.purpose && <span className="table-subtext">Tujuan: {request.purpose}</span>}
                    </th>
                    <td data-label="Barang">{request.item_name}{request.archived_at ? " · Diarsipkan" : ""}</td>
                    <td data-label="Jumlah">{request.quantity}</td>
                    <td data-label="Periode">{formatDate(request.start_date)} – {formatDate(request.end_date)}</td>
                    <td data-label="Status"><StatusLabel status={request.status} /></td>
                    <td data-label="Tindakan">
                      {request.status === "PENDING" && (
                        <div className="row-actions">
                          <form action={approveRequestAction}>
                            <input type="hidden" name="loanId" value={request.id} />
                            <ConfirmSubmit
                              className="button button-primary"
                              message={`Setujui ${request.quantity} unit ${request.item_name}? Stok akan dipesan segera.`}
                            >
                              Setujui
                            </ConfirmSubmit>
                          </form>
                          <ActionSheet trigger="Tolak" title={`Tolak pengajuan ${request.reference_number}`}>
                            <form action={rejectRequestAction} className="inline-form">
                              <input type="hidden" name="loanId" value={request.id} />
                              <div className="field">
                                <label htmlFor={`reject-${request.id}`}>Alasan penolakan</label>
                                <textarea id={`reject-${request.id}`} name="reason" minLength={5} maxLength={500} required />
                              </div>
                              <ConfirmSubmit
                                className="button button-danger"
                                message="Tolak pengajuan ini?"
                              >
                                Konfirmasi penolakan
                              </ConfirmSubmit>
                            </form>
                          </ActionSheet>
                        </div>
                      )}
                      {request.status === "RESERVED" && (
                        <div className="row-actions">
                          <form action={handOverAction}>
                            <input type="hidden" name="loanId" value={request.id} />
                            <ConfirmSubmit
                              className="button button-primary"
                              message={`Catat penyerahan ${request.quantity} unit ${request.item_name}?`}
                            >
                              Serahkan barang
                            </ConfirmSubmit>
                          </form>
                          <ActionSheet trigger="Ubah reservasi" title={`Ubah reservasi ${request.reference_number}`}>
                            <form action={editReservationAction} className="inline-form">
                              <input type="hidden" name="loanId" value={request.id} />
                              <div className="field">
                                <label htmlFor={`edit-quantity-${request.id}`}>Jumlah</label>
                                <input id={`edit-quantity-${request.id}`} name="quantity" type="number" min={1} max={10000} defaultValue={request.quantity} required />
                              </div>
                              <div className="field">
                                <label htmlFor={`edit-start-${request.id}`}>Tanggal mulai</label>
                                <input id={`edit-start-${request.id}`} name="startDate" type="date" defaultValue={request.start_date} required />
                              </div>
                              <div className="field">
                                <label htmlFor={`edit-end-${request.id}`}>Tanggal selesai</label>
                                <input id={`edit-end-${request.id}`} name="endDate" type="date" defaultValue={request.end_date} required />
                              </div>
                              <div className="field">
                                <label htmlFor={`edit-reason-${request.id}`}>Alasan perubahan</label>
                                <textarea id={`edit-reason-${request.id}`} name="reason" minLength={5} maxLength={500} required />
                              </div>
                              <button className="button button-secondary" type="submit">Simpan perubahan</button>
                            </form>
                          </ActionSheet>
                          <ActionSheet trigger="Batalkan reservasi" title={`Batalkan reservasi ${request.reference_number}`}>
                            <form action={cancelReservationAction} className="inline-form">
                              <input type="hidden" name="loanId" value={request.id} />
                              <div className="field">
                                <label htmlFor={`cancel-reason-${request.id}`}>Alasan pembatalan</label>
                                <textarea id={`cancel-reason-${request.id}`} name="reason" minLength={5} maxLength={500} required />
                              </div>
                              <ConfirmSubmit
                                className="button button-danger"
                                message="Batalkan reservasi? Stok yang dipesan akan dikembalikan ke tersedia."
                              >
                                Konfirmasi pembatalan
                              </ConfirmSubmit>
                            </form>
                          </ActionSheet>
                        </div>
                      )}
                      {!["PENDING", "RESERVED"].includes(request.status) && (
                        <span className="muted">Tidak ada tindakan</span>
                      )}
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
