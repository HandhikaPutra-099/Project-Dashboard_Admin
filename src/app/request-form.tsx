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
      <section className="surface stack" aria-live="polite">
        <h2>Pengajuan diterima</h2>
        <p>Simpan nomor referensi ini untuk catatan Anda. Admin UKM akan meninjau pengajuan.</p>
        <p className="reference-number" aria-label="Nomor referensi">{state.reference}</p>
      </section>
    );
  }

  if (items.length === 0) {
    return (
      <section className="surface stack">
        <h2>Belum ada barang tersedia</h2>
        <p className="muted">Saat ini belum ada barang yang dapat diajukan. Silakan coba kembali nanti.</p>
      </section>
    );
  }

  return (
    <form action={action} className="surface stack">
      <h2>Form pengajuan</h2>
      <input type="hidden" name="operationId" value={operationId} />
      <div className="honeypot" aria-hidden="true">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <div className="field">
        <label htmlFor="requesterName">Nama</label>
        <input id="requesterName" name="requesterName" required maxLength={120} autoComplete="name" />
      </div>
      <div className="field">
        <label htmlFor="requesterContact">Email atau nomor telepon</label>
        <input id="requesterContact" name="requesterContact" required maxLength={254} />
      </div>
      <div className="field">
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
      <div className="form-grid">
        <div className="field">
          <label htmlFor="startDate">Tanggal mulai</label>
          <input id="startDate" name="startDate" type="date" required />
        </div>
        <div className="field">
          <label htmlFor="endDate">Tanggal selesai</label>
          <input id="endDate" name="endDate" type="date" required />
        </div>
      </div>
      <div className="field">
        <label htmlFor="purpose">Tujuan peminjaman <span className="muted">(opsional)</span></label>
        <textarea id="purpose" name="purpose" maxLength={500} />
      </div>
      {state.error && <p className="error-text" role="alert">{state.error}</p>}
      <p className="muted form-note">Tanggal menggunakan kalender lokal. Tanggal selesai dihitung inklusif.</p>
      <p className="muted form-note">
        Data identitas dan tujuan pengajuan akan dianonimkan 12 bulan setelah pengajuan ditutup.
      </p>
      <button className="button button-primary" type="submit" disabled={pending}>
        {pending ? "Mengirim..." : "Kirim pengajuan"}
      </button>
    </form>
  );
}
