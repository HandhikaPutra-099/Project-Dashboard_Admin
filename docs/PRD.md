# PRD — UKM Inventory Admin Dashboard
> Product Requirements Document (MVP)

> Implementation detail and approved business rules are recorded in [mvp-baseline.md](./mvp-baseline.md). Where this draft's workflow or status wording differs, follow the approved baseline; the PRD continues to define MVP scope and non-goals.

## 1. Tujuan & Ringkasan Masalah
UKM sering mengalami kekacauan data inventaris karena pencatatan manual yang tidak sinkron dengan pengajuan anggota. MVP ini bertujuan menyediakan dashboard admin terpusat untuk memvalidasi permintaan peminjaman, mengelola stok real-time, dan mencatat siklus hidup aset secara digital. Nilai intinya adalah transparansi status aset dan efisiensi waktu bagi pengurus dalam menyetujui atau menolak permintaan.

## 2. Target Pengguna
*   **Ketua UKM:** Membutuhkan visibilitas tinggi atas status aset kritis dan persetujuan cepat untuk kegiatan mendesak.
*   **Bendahara/Pengurus Inventaris:** Bertanggung jawab atas akurasi stok fisik vs digital serta pencatatan pengembalian barang.

## 3. Fitur Utama

### F1. Autentikasi & Akses Admin
Pengguna terdaftar (Ketua/Bendahara) dapat masuk ke sistem menggunakan kredensial email/password untuk mengakses area privat.
Selesai jika:
- User berhasil login dan diarahkan ke halaman Dashboard utama.
- User tanpa sesi valid tidak bisa mengakses rute `/admin/*`.
- Logout berfungsi menghapus sesi dan mengembalikan user ke halaman login.

### F2. Manajemen Inventaris Dasar
Admin dapat melihat daftar barang UKM dan jumlah tersedia, dipesan, dipinjam, serta rusak. Total fisik merupakan jumlah dari keempat kelompok tersebut.
Selesai jika:
- Tabel inventaris menampilkan nama, kategori opsional, jumlah total, serta ringkasan ketersediaan dan kondisi.
- Admin dapat menambah barang dengan nama, deskripsi, dan jumlah awal. Kategori bersifat opsional.
- Perubahan stok otomatis tercermin setelah persetujuan, penyerahan, pengembalian, atau penyesuaian.
- Barang yang memiliki riwayat transaksi diarsipkan, bukan dihapus permanen.

### F3. Proses Persetujuan Pengajuan Pinjam
Admin meninjau pengajuan yang dikirim anggota melalui form publik tanpa akun, lalu dapat menyetujui atau menolaknya.
Selesai jika:
- Dashboard menampilkan tab "Pengajuan Baru" berisi detail pemohon, barang, dan durasi.
- Form meminta nama, email atau nomor telepon, barang, jumlah, tanggal mulai, dan tanggal selesai. Tujuan peminjaman opsional.
- Setelah pengajuan dikirim, pemohon melihat konfirmasi dan nomor referensi. Tidak ada pelacakan status publik.
- Aksi "Setujui" memindahkan jumlah dari tersedia ke dipesan. Admin mengonfirmasi penyerahan secara terpisah.
- Aksi "Tolak" meminta input alasan penolakan dan mengubah status menjadi "Ditolak".

### F4. Pencatatan Pengembalian Aset
Admin dapat mencatat pengembalian sebagian atau penuh dan kondisi barang yang diterima.
Selesai jika:
- Daftar "Sedang Dipinjam" menampilkan transaksi aktif dengan tanggal jatuh tempo.
- Admin mencatat jumlah baik dan rusak secara terpisah. Barang baik kembali ke tersedia; barang rusak tetap tidak tersedia.
- Jumlah pengembalian tidak melebihi sisa pinjaman. Saldo berubah secara atomik dan riwayat menyimpan waktu serta Admin.
- Transaksi yang melewati tanggal selesai ditandai terlambat dan tetap dipinjam sampai dikembalikan atau di-write-off sebagai kehilangan.

## 4. Batasan Scope (In-Scope MVP)
*   Satu tingkat akses Admin untuk Ketua dan Bendahara, dengan akun individual.
*   Form pengajuan publik tanpa akun anggota dan tanpa pelacakan status publik.
*   CRUD dasar inventaris (Create, Read, Update Stock, Archive Item).
*   Alur pengajuan: Pending -> Approved/Reserved -> Handed Over/Borrowed -> Partial Return/Returned, atau Rejected/Cancelled/Lost.
*   Stok agregat tersedia, dipesan, dipinjam, dan rusak, dengan PostgreSQL untuk persistensi serta log transaksi.

## 5. Apa yang Tidak Dibuat (Non-Goals)
*   Portal login atau akun untuk anggota.
*   Sistem Notifikasi Email/Push Notification otomatis.
*   Integrasi QR Code/Barcode scanning untuk identifikasi fisik barang.
*   Laporan analitik kompleks (grafik tren peminjaman bulanan/tahunan).
*   Multi-tenant support (sistem khusus untuk satu UKM saja per instance).

## 6. Model Data Konsep
*   **User:** id, email, password_hash, role (admin), created_at, deactivated_at.
*   **InventoryItem:** id, name, description, optional category, available_quantity, reserved_quantity, borrowed_quantity, damaged_quantity, archived_at. Total fisik diturunkan dari jumlah keempat bucket stok.
*   **LoanRequest:** id, reference_number, requester_name, requester_contact, optional purpose, item_id (FK), quantity, start_date, end_date, status, rejection_reason, created_at.
*   **Handover/Return:** catatan penyerahan penuh dan satu atau lebih catatan pengembalian, dengan jumlah baik/rusak, waktu, dan Admin pelaksana.
*   **StockMovement:** perubahan bucket stok, alasan, waktu, Admin, dan referensi transaksi terkait.
*   **AuditLog:** Admin pelaku, waktu, jenis tindakan, entitas, serta nilai sebelum/sesudah yang relevan.