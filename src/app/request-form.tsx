"use client";

import { useActionState } from "react";
import type { RequestFormState } from "./actions";
import { submitRequestAction } from "./actions";

export function RequestForm({
  items,
  operationId,
}: {
  items: Array<{ id: string; name: string; available: number }>;
  operationId: string;
}) {
  const [state, action, pending] = useActionState<RequestFormState, FormData>(
    submitRequestAction,
    {},
  );

  if (state.reference) {
    return (
      <section className="surface public-result" aria-live="polite">
        <span className="public-result-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none">
            <path d="m5 12.5 4.5 4.5L19 7" />
          </svg>
        </span>
        <div className="stack">
          <h2>Pengajuan diterima</h2>
          <p className="muted">Simpan nomor referensi ini untuk catatan Anda. Admin UKM akan meninjau pengajuan.</p>
          <p className="reference-number" aria-label="Nomor referensi">{state.reference}</p>
        </div>
      </section>
    );
  }

  if (items.length === 0) {
    return (
      <section className="surface public-empty-state">
        <span className="public-empty-icon" aria-hidden="true">
          <svg viewBox="0 0 48 48" fill="none">
            <path d="m8 16 16-8 16 8v17L24 42 8 33V16Z" />
            <path d="m8 16 16 9 16-9M24 25v17m-8-27 16 9" />
          </svg>
        </span>
        <div className="stack">
          <h2>Belum ada barang untuk dipinjam</h2>
          <p className="muted">Belum ada inventaris aktif dengan stok tersedia. Silakan coba kembali nanti.</p>
        </div>
      </section>
    );
  }

  return (
    <form action={action} className="surface request-form">
      <div className="request-form-heading">
        <div className="stack">
          <h2>Form pengajuan</h2>
          <p className="muted">Lengkapi data peminjam dan barang yang dibutuhkan.</p>
        </div>
        <p className="request-item-count">{items.length} pilihan barang</p>
      </div>
      <input type="hidden" name="operationId" value={operationId} />
      <div className="honeypot" aria-hidden="true">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <fieldset className="request-fieldset">
        <legend>Data peminjam</legend>
        <div className="request-fields-grid">
          <div className="field">
            <label htmlFor="requesterName">Nama</label>
            <input id="requesterName" name="requesterName" required maxLength={120} autoComplete="name" />
          </div>
          <div className="field">
            <label htmlFor="requesterContact">Email atau nomor telepon</label>
            <input id="requesterContact" name="requesterContact" required maxLength={254} />
          </div>
        </div>
      </fieldset>
      <fieldset className="request-fieldset">
        <legend>Rincian peminjaman</legend>
        <div className="request-fields-grid">
          <div className="field request-field-wide">
            <label htmlFor="itemId">Barang</label>
            <select id="itemId" name="itemId" required defaultValue="">
              <option value="" disabled>Pilih barang</option>
              {items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} | tersedia {item.available}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="quantity">Jumlah</label>
            <input id="quantity" name="quantity" type="number" min={1} max={10000} required />
          </div>
          <div className="field">
            <label htmlFor="startDate">Tanggal mulai</label>
            <input id="startDate" name="startDate" type="date" required />
          </div>
          <div className="field">
            <label htmlFor="endDate">Tanggal selesai</label>
            <input id="endDate" name="endDate" type="date" required />
          </div>
          <div className="field request-field-wide">
            <label htmlFor="purpose">Tujuan peminjaman <span className="muted">(opsional)</span></label>
            <textarea id="purpose" name="purpose" maxLength={500} />
          </div>
        </div>
      </fieldset>
      {state.error && <p className="error-text" role="alert">{state.error}</p>}
      <div className="request-form-footer">
        <p className="muted form-note">Tanggal selesai dihitung inklusif. Data peminjam akan dianonimkan 12 bulan setelah pengajuan ditutup.</p>
        <button className="button button-primary" type="submit" disabled={pending}>
          {pending ? "Mengirim..." : "Kirim pengajuan"}
        </button>
      </div>
    </form>
  );
}
