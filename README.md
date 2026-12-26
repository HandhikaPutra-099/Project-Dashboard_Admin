# Sistem Inventaris UKM

Aplikasi Next.js untuk pengajuan peminjaman inventaris UKM dan pengelolaan Admin. Anggota mengajukan barang melalui formulir publik, sementara Admin memproses reservasi, penyerahan, pengembalian, penyesuaian stok, dan audit melalui PostgreSQL.

## Teknologi

- Next.js 15 App Router, React, TypeScript
- PostgreSQL dengan `pg` dan SQL migrations
- Better Auth untuk autentikasi email/password dan sesi database
- Validasi input dengan Zod
- Vitest untuk tes domain dan integrasi database
- Vercel untuk deployment aplikasi dan cron maintenance

## Persyaratan

- Node.js 20.9 atau lebih baru
- npm
- PostgreSQL 16 atau lebih baru
- Akses database PostgreSQL langsung untuk migrasi. Runtime dapat menggunakan URL connection pool dari provider.

## Persiapan lokal

1. Pasang dependensi:

   ```sh
   npm install
   ```

2. Salin `.env.example` menjadi `.env.local`, lalu isi URL PostgreSQL, URL aplikasi, dan tiga secret unik. Buat secret acak minimal 32 byte menggunakan password manager atau secret manager. Jangan menaruh nilainya di command history, output log, atau repository. Buat nilai terpisah untuk `BETTER_AUTH_SECRET`, `RATE_LIMIT_SECRET`, dan `CRON_SECRET`. Jangan commit `.env.local`.

   - `DATABASE_URL`: URL koneksi runtime, gunakan connection pool provider bila deployment serverless memerlukannya.
   - `DIRECT_URL`: koneksi PostgreSQL langsung untuk migrasi. Runner migrasi wajib memakai URL ini dan tidak fallback ke `DATABASE_URL`.
   - `BETTER_AUTH_URL`: origin aplikasi, misalnya `http://localhost:3000` atau URL production. Origin ini menjadi satu-satunya trusted origin.
   - `BETTER_AUTH_SECRET`: secret Better Auth minimal 32 byte dan harus berbeda dari secret lain.
   - `RATE_LIMIT_SECRET`: kunci HMAC untuk menyamarkan alamat rate-limit, minimal 32 byte dan berbeda dari secret lain.
   - `CRON_SECRET`: secret endpoint maintenance, minimal 32 byte dan berbeda dari secret lain.

3. Terapkan migrasi:

   ```sh
   npm run db:migrate
   ```

   Perintah ini aman dijalankan ulang dan memakai advisory lock PostgreSQL. Migrasi `0007_better_auth.sql` menambah tabel Better Auth dan memigrasikan hash akun lama tanpa mengubah ID pengguna atau foreign key transaksi/audit. Tabel/kolom autentikasi lama tetap dipertahankan untuk verifikasi rollback; tidak ada tabel sesi custom karena sesi lama berupa JWT stateless. Terapkan migrasi dalam jendela cutover, lalu deploy versi Better Auth agar semua Admin harus login ulang.

4. Buat akun Admin pertama dari terminal interaktif:

   ```sh
   npm run admin:create
   ```

   Perintah akan meminta email dan kata sandi tanpa menampilkan kata sandi. Kata sandi minimal 12 karakter, tidak disimpan plaintext, dan tidak disediakan password bawaan. Hash scrypt lama dipertahankan melalui custom password verifier Better Auth agar akun yang ada tetap dapat login. Buat akun Ketua dan Bendahara secara terpisah. Untuk pemulihan:

   ```sh
   npm run admin:reset
   ```

   Reset kata sandi mengganti hash, mencabut sesi Better Auth, dan mempertahankan ID akun. Jangan meneruskan kata sandi sebagai argumen shell atau menyalinnya ke log.

5. Jalankan aplikasi:

   ```sh
   npm run dev
   ```

   Form publik tersedia di `/`. Area Admin tersedia di `/admin/login`.

## Tes, lint, dan build

```sh
npm test
npm run lint
npm run typecheck
npm run build
```

Tes unit tidak memerlukan database. Untuk menjalankan tes transaksi integrasi, siapkan database uji yang kosong dan sudah dimigrasikan, lalu berikan URL hanya pada proses tes:

```powershell
$env:DATABASE_URL="postgresql://..."
$env:DIRECT_URL=$env:DATABASE_URL
npm run db:migrate
$env:TEST_DATABASE_URL=$env:DATABASE_URL
npm test
Remove-Item Env:DIRECT_URL
Remove-Item Env:DATABASE_URL
Remove-Item Env:TEST_DATABASE_URL
```

Gunakan database khusus pengujian. Tes integrasi membuat dan membersihkan record sendiri.

## Fitur MVP

- Login Admin melalui Better Auth, sesi database ber-cookie HttpOnly/SameSite Strict dengan masa berlaku 8 jam, validasi server-side, dan provisioning akun melalui operator. Pendaftaran publik dinonaktifkan.
- Dashboard berisi hitungan pengajuan, reservasi, pinjaman aktif, dan keterlambatan dari database.
- Inventaris agregat dengan saldo tersedia, dipesan, dipinjam, dan rusak.
- Form publik tanpa akun, dengan validasi server, rate limiting, honeypot, dan nomor referensi.
- Persetujuan yang mereservasi stok, penyerahan terpisah, perubahan atau pembatalan reservasi beralasan.
- Pengembalian parsial baik/rusak serta write-off kehilangan yang idempoten.
- Penyesuaian stok, arsip, audit log, rekonsiliasi ledger, dan anonimisasi data pemohon setelah 12 bulan.
- PostgreSQL menguji saldo stok terhadap movement ledger dan jumlah reservasi/pinjaman melalui deferred constraint triggers.

Stok diperlakukan secara konservatif. Persetujuan langsung memesan unit, tanpa menghitung ulang ketersediaan berdasarkan jadwal yang tidak bertabrakan. Keterlambatan tidak otomatis menjadi kehilangan. Pengarsipan mempertahankan histori dan saldo, serta mencegah pengajuan baru.

## Deployment

1. Buat project Vercel dan PostgreSQL terkelola. Konfigurasikan URL runtime dan URL langsung di environment variables production, serta pasang `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `RATE_LIMIT_SECRET`, dan `CRON_SECRET` yang berbeda.
2. Verifikasi provider mendukung transaksi PostgreSQL, row locking, koneksi runtime, backup otomatis 30 hari, RPO maksimal 24 jam, dan RTO maksimal satu hari kerja. Target tersebut belum dapat dikonfirmasi sebelum provider dipilih.
3. Uji pemulihan backup ke database non-production dan catat runbook sebelum launch. Ulangi uji pemulihan secara berkala.
4. Terapkan migrasi dengan `npm run db:deploy` menggunakan koneksi langsung yang sesuai. Pastikan migrasi akun selesai dan data jumlah akun/hashes cocok sebelum mengalihkan trafik ke versi Better Auth.
5. Buat dua akun Admin melalui proses operator yang aman.
6. Deploy aplikasi. `vercel.json` menjalankan `/api/maintenance` setiap hari pukul 03:00 UTC. Vercel mengirim `Authorization: Bearer $CRON_SECRET`; endpoint menganonimkan paling banyak 5.000 pengajuan per eksekusi dan membersihkan rate-limit kedaluwarsa. Pastikan cron aktif dan secret tersedia.
7. Jangan menaruh URL database atau secret di repository, tiket, log, atau command history.

## Operasi data

- `npm run data:anonymize` menjalankan satu batch maksimal 500 pengajuan tertutup yang sudah berumur 12 bulan.
- Endpoint cron memproses beberapa batch setiap eksekusi.
- Rekonsiliasi saldo dan stock movement tersedia di halaman Admin Inventaris. Constraint database juga menolak transaksi yang membuat saldo tidak cocok dengan ledger atau jumlah pinjaman/reservasi.
- Item dengan histori disimpan dan diarsipkan, tidak dihapus permanen.

## Batasan operasional

Repository ini tidak memilih provider PostgreSQL dan belum dapat membuktikan target backup atau pemulihan produksi. Pastikan syarat backup, pooling, jadwal cron, dan restore diuji pada provider yang dipilih sebelum deployment publik.
