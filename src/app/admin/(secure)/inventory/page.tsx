import { listInventory, getStockReconciliation } from "@/lib/inventory";
import { AdminPageHeading } from "../../admin-page-heading";
import { ActionSheet } from "../../action-sheet";
import { ActionNotice } from "../../notice";
import { ConfirmSubmit } from "../../confirm-submit";
import { adjustInventoryAction, archiveInventoryAction, createInventoryAction } from "../../actions";

const adjustmentOptions = [
  ["RECEIVE", "Penerimaan barang"],
  ["COUNT_ADD", "Koreksi tambah"],
  ["COUNT_REMOVE", "Koreksi kurang"],
  ["MARK_DAMAGED", "Tandai rusak"],
  ["REPAIR", "Perbaikan barang"],
  ["WRITE_OFF_AVAILABLE", "Hapus stok tersedia"],
  ["WRITE_OFF_DAMAGED", "Hapus stok rusak"],
];

export default async function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const [items, reconciliation] = await Promise.all([
    listInventory(true),
    getStockReconciliation(),
  ]);
  return (
    <div className="stack">
      <AdminPageHeading
        eyebrow="UKM · Inventaris"
        title="Inventaris"
        description="Kelola saldo berdasarkan kondisi dan status peminjaman."
        actions={
          <ActionSheet
            trigger="Tambah barang"
            title="Tambah barang"
            className="button button-primary inventory-fab"
            triggerAriaLabel="Tambah barang"
          >
            <form action={createInventoryAction} className="stack">
              <div className="field">
                <label htmlFor="item-name">Nama barang</label>
                <input id="item-name" name="name" required maxLength={120} />
              </div>
              <div className="field">
                <label htmlFor="item-category">Kategori <span className="muted">(opsional)</span></label>
                <input id="item-category" name="category" maxLength={80} />
              </div>
              <div className="field">
                <label htmlFor="item-description">Deskripsi</label>
                <textarea id="item-description" name="description" maxLength={1000} />
              </div>
              <div className="field field-compact">
                <label htmlFor="initial-quantity">Jumlah awal</label>
                <input id="initial-quantity" name="initialQuantity" type="number" min={0} max={100000} defaultValue={0} required />
              </div>
              <button className="button button-primary" type="submit">Simpan barang</button>
            </form>
          </ActionSheet>
        }
      />
      <ActionNotice searchParams={searchParams} />
      {reconciliation.length > 0 && (
        <section className="notice notice-error" role="alert">
          Rekonsiliasi menemukan {reconciliation.length} barang dengan selisih saldo dan ledger.
          Periksa detail sebelum membuat perubahan stok.
          <ul>
            {reconciliation.map((item) => (
              <li key={item.id}>
                {item.name}: saldo {item.available}/{item.reserved}/{item.borrowed}/{item.damaged},
                ledger {item.ledgerAvailable}/{item.ledgerReserved}/{item.ledgerBorrowed}/{item.ledgerDamaged}
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="surface stack" aria-labelledby="inventory-list-heading">
        <div className="section-heading">
          <div>
            <h2 id="inventory-list-heading">Daftar barang</h2>
            <p className="muted">{items.length} barang termasuk arsip.</p>
          </div>
        </div>
        {items.length === 0 ? (
          <p className="muted">Belum ada barang. Tambahkan barang untuk mulai mencatat stok.</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">Barang</th>
                  <th scope="col">Total</th>
                  <th scope="col">Tersedia</th>
                  <th scope="col">Dipesan</th>
                  <th scope="col">Dipinjam</th>
                  <th scope="col">Rusak</th>
                  <th scope="col">Kelola</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <th scope="row">
                      <strong>{item.name}</strong>
                      <span className="table-subtext">{item.category ?? "Tanpa kategori"}{item.archivedAt ? " · Diarsipkan" : ""}</span>
                    </th>
                    <td data-label="Total">{item.total}</td>
                    <td data-label="Tersedia">{item.available}</td>
                    <td data-label="Dipesan">{item.reserved}</td>
                    <td data-label="Dipinjam">{item.borrowed}</td>
                    <td data-label="Rusak">{item.damaged}</td>
                    <td data-label="Kelola">
                      <div className="row-actions">
                        <ActionSheet trigger="Detail" title={item.name}>
                          <dl className="inventory-detail-list">
                            <div><dt>Kategori</dt><dd>{item.category ?? "Tanpa kategori"}</dd></div>
                            <div><dt>Deskripsi</dt><dd>{item.description || "Tidak ada deskripsi."}</dd></div>
                            <div><dt>Total fisik</dt><dd>{item.total}</dd></div>
                            <div><dt>Tersedia</dt><dd>{item.available}</dd></div>
                            <div><dt>Dipesan</dt><dd>{item.reserved}</dd></div>
                            <div><dt>Dipinjam</dt><dd>{item.borrowed}</dd></div>
                            <div><dt>Rusak</dt><dd>{item.damaged}</dd></div>
                          </dl>
                        </ActionSheet>
                        {!item.archivedAt && (
                          <>
                            <ActionSheet trigger="Ubah stok" title={`Ubah stok: ${item.name}`}>
                            <form action={adjustInventoryAction} className="inline-form">
                              <input type="hidden" name="itemId" value={item.id} />
                              <div className="field">
                                <label htmlFor={`action-${item.id}`}>Tindakan</label>
                                <select id={`action-${item.id}`} name="action" defaultValue="RECEIVE">
                                  {adjustmentOptions
                                    .filter(([value]) => !item.archivedAt || [
                                      "COUNT_REMOVE",
                                      "MARK_DAMAGED",
                                      "REPAIR",
                                      "WRITE_OFF_AVAILABLE",
                                      "WRITE_OFF_DAMAGED",
                                    ].includes(value))
                                    .map(([value, label]) => (
                                    <option key={value} value={value}>{label}</option>
                                  ))}
                                </select>
                              </div>
                              <div className="field">
                                <label htmlFor={`quantity-${item.id}`}>Jumlah</label>
                                <input id={`quantity-${item.id}`} name="quantity" type="number" min={1} max={100000} required />
                              </div>
                              <div className="field">
                                <label htmlFor={`reason-${item.id}`}>Alasan</label>
                                <input id={`reason-${item.id}`} name="reason" minLength={5} maxLength={500} required />
                              </div>
                              <button className="button button-secondary" type="submit">Simpan penyesuaian</button>
                            </form>
                            </ActionSheet>
                            <form action={archiveInventoryAction}>
                            <input type="hidden" name="id" value={item.id} />
                            <ConfirmSubmit
                              className="button button-danger"
                              message={`Arsipkan ${item.name}? Barang tetap tercatat, tetapi tidak dapat dipilih untuk pengajuan baru.`}
                            >
                              Arsipkan
                            </ConfirmSubmit>
                            </form>
                          </>
                        )}
                      </div>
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
