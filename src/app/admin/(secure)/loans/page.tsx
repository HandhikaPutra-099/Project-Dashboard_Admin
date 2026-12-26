import { randomUUID } from "node:crypto";
import { listLoans } from "@/lib/loans";
import { ActionSheet } from "../../action-sheet";
import { ActionNotice, formatDate, StatusLabel } from "../../notice";
import { ConfirmSubmit } from "../../confirm-submit";
import { recordReturnAction, writeOffAction } from "../../actions";

export default async function LoansPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const loans = await listLoans();
  return (
    <div className="stack">
      <header className="page-heading">
        <div>
          <p className="muted">UKM · Peminjaman</p>
          <h1>Sedang dipinjam</h1>
          <p className="muted">Catat pengembalian yang benar-benar diterima atau kehilangan yang telah dikonfirmasi.</p>
        </div>
      </header>
      <ActionNotice searchParams={searchParams} />
      <section className="surface stack">
        {loans.length === 0 ? (
          <p className="muted">Tidak ada barang yang sedang dipinjam.</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">Pemohon</th>
                  <th scope="col">Barang</th>
                  <th scope="col">Jumlah awal</th>
                  <th scope="col">Sisa</th>
                  <th scope="col">Jatuh tempo</th>
                  <th scope="col">Status</th>
                  <th scope="col">Pencatatan</th>
                </tr>
              </thead>
              <tbody>
                {loans.map((loan) => {
                  const outstanding =
                    loan.quantity -
                    loan.returned_good_quantity -
                    loan.returned_damaged_quantity -
                    loan.lost_quantity;
                  return (
                    <tr key={loan.id}>
                      <th scope="row">
                        <strong>{loan.requester_name ?? "Data pemohon dianonimkan"}</strong>
                        <span className="table-subtext">{loan.requester_contact ?? loan.reference_number}</span>
                      </th>
                      <td data-label="Barang">{loan.item_name}</td>
                      <td data-label="Jumlah awal">{loan.quantity}</td>
                      <td data-label="Sisa">{outstanding}</td>
                      <td data-label="Jatuh tempo">{formatDate(loan.end_date)}</td>
                      <td data-label="Status">
                        {loan.is_overdue && <span className="status-label status-warning">Terlambat</span>}
                        {!loan.is_overdue && <StatusLabel status={loan.status} />}
                      </td>
                      <td data-label="Pencatatan">
                        <div className="row-actions">
                          <ActionSheet trigger="Catat pengembalian" title={`Pengembalian: ${loan.item_name}`}>
                            <form action={recordReturnAction} className="inline-form">
                              <input type="hidden" name="loanId" value={loan.id} />
                              <input type="hidden" name="operationId" value={randomUUID()} />
                              <p className="muted">Sisa yang belum selesai: {outstanding} unit.</p>
                              <div className="field">
                                <label htmlFor={`good-${loan.id}`}>Kondisi baik</label>
                                <input id={`good-${loan.id}`} name="goodQuantity" type="number" min={0} max={outstanding} defaultValue={0} required />
                              </div>
                              <div className="field">
                                <label htmlFor={`damaged-${loan.id}`}>Kondisi rusak</label>
                                <input id={`damaged-${loan.id}`} name="damagedQuantity" type="number" min={0} max={outstanding} defaultValue={0} required />
                              </div>
                              <div className="field">
                                <label htmlFor={`return-reason-${loan.id}`}>Catatan <span className="muted">(opsional)</span></label>
                                <textarea id={`return-reason-${loan.id}`} name="reason" maxLength={500} />
                              </div>
                              <button className="button button-primary" type="submit">Simpan pengembalian</button>
                            </form>
                          </ActionSheet>
                          <ActionSheet trigger="Catat kehilangan" title={`Catat kehilangan: ${loan.item_name}`}>
                            <form action={writeOffAction} className="inline-form">
                              <input type="hidden" name="loanId" value={loan.id} />
                              <input type="hidden" name="operationId" value={randomUUID()} />
                              <div className="field">
                                <label htmlFor={`loss-quantity-${loan.id}`}>Jumlah hilang</label>
                                <input id={`loss-quantity-${loan.id}`} name="quantity" type="number" min={1} max={outstanding} required />
                              </div>
                              <div className="field">
                                <label htmlFor={`loss-reason-${loan.id}`}>Alasan kehilangan</label>
                                <textarea id={`loss-reason-${loan.id}`} name="reason" minLength={5} maxLength={500} required />
                              </div>
                              <ConfirmSubmit
                                className="button button-danger"
                                message="Konfirmasi kehilangan? Jumlah ini akan dihapus dari saldo stok dipinjam secara permanen."
                              >
                                Konfirmasi write-off
                              </ConfirmSubmit>
                            </form>
                          </ActionSheet>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
