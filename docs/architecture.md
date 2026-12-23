# Panduan Arsitektur & Aturan Teknis: saya mau membuat project dashboard admin untuk sistem peminj

> Keputusan implementasi yang telah disetujui dan checklist pelaksanaan ada di [mvp-baseline.md](./mvp-baseline.md). Dokumen tersebut menggantikan pilihan yang sebelumnya ditandai "dipilih AI" dan merinci alur stok serta transaksi tanpa mengubah stack.

## Pilihan Teknologi (Tech Stack)
- **Fullstack Framework**: Next.js 15 (App Router)
- **Database**: PostgreSQL
- **Deploy**: Vercel
- **Pola Arsitektur**: fullstack

## Keputusan Spesifikasi & Pertanyaan Terjawab
- **Siapa saja yang memakai dashboard ini?**: Ketua dan Bendahara UKM, dengan akun terpisah dan hak akses Admin yang sama.
- **Apa alur utama versi pertama?**: Pengajuan, persetujuan yang memesan stok, penyerahan, pengembalian sebagian atau penuh, dan pencatatan kondisi barang.
- **Bagaimana anggota mengajukan pinjaman?**: Melalui form publik tanpa akun anggota. Admin meninjau dan memproses pengajuan.

## Konvensi Rekayasa Perangkat Lunak
1. **Keterbacaan**: Utamakan kode yang jelas dan memiliki kepemilikan layer yang tegas.
2. **Keamanan Boundary**: Validasi semua input pengguna di API boundary (server-side).
3. **Konsistensi Gaya**: Ikuti pola penamaan file dan struktur folder yang sudah ada di codebase.

## Autentikasi Admin
- Better Auth menjadi satu-satunya implementasi autentikasi resmi. Gunakan `pg.Pool`, handler App Router di `/api/auth/[...all]`, dan client `createAuthClient`.
- Aktifkan email/password dan nonaktifkan pendaftaran publik. Akun dibuat atau dipulihkan hanya melalui proses operator; tidak ada role berbeda untuk Ketua dan Bendahara.
- `requireAdmin` harus memvalidasi sesi Better Auth melalui API server dan memastikan akun belum dinonaktifkan pada setiap route/action terlindungi.
- Cookie sesi harus HttpOnly, SameSite Strict, Secure di production, dan berumur 8 jam. Trusted origin hanya origin `BETTER_AUTH_URL`.
- Rate limiting memakai penyimpanan PostgreSQL atomik yang sudah tersedia; di Vercel, alamat klien dibaca dari `x-forwarded-for` yang ditulis ulang oleh platform. Hash scrypt legacy tetap diverifikasi melalui opsi password Better Auth agar ID akun, audit, dan foreign key tidak berubah.
- Migrasi autentikasi bersifat aditif. Jangan menghapus `users.password_hash` atau `session_version` sebelum cutover serta verifikasi akun berhasil; JWT custom lama tidak diterima oleh Better Auth sehingga Admin login ulang.
