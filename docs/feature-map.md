# Flow Aplikasi: saya mau membuat project dashboard admin untuk sistem peminj

## Diagram Alur Pengguna (Mermaid)

```mermaid
flowchart TD
  %% Nodes
  start(["Login Admin UKM"]):::terminal
  dashboard["Lihat Dashboard"]
  check_req["Cek Pengajuan Pinjam"]
  decision_approve{"Setujui Permintaan?"}:::decision
  reject["Tolak & Beri Alasan"]
  approve["Konfirmasi Persetujuan"]
  update_stock["Update Stok Inventaris"]
  end_success(["Status Peminjaman Aktif"]):::terminal

  %% Edges / Relations
  start --> dashboard
  dashboard --> check_req
  check_req --> decision_approve
  decision_approve -->|Tidak| reject
  decision_approve -->|Ya| approve
  approve --> update_stock
  update_stock --> end_success
  reject --> check_req

  %% Visual Styling
  classDef terminal fill:#2a706b,stroke:#1f5550,color:#ffffff,stroke-width:2px;
  classDef decision fill:#fdecea,stroke:#e0605c,color:#1f2421,stroke-width:2px;
```

## Langkah Alur
1. Login Admin UKM (Mulai)
2. Lihat Dashboard (Langkah)
3. Cek Pengajuan Pinjam (Langkah)
4. Setujui Permintaan? (Keputusan)
5. Tolak & Beri Alasan (Langkah)
6. Konfirmasi Persetujuan (Langkah)
7. Update Stok Inventaris (Langkah)
8. Status Peminjaman Aktif (Selesai)
