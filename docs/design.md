# Design System — Inventaris UKM

> Gunakan token di dokumen ini untuk seluruh UI. Arah mint dan teal mengadaptasi referensi CoachPro ke dashboard kerja UKM, tanpa menyalin aset atau layout olahraga.

## Arah visual

- **Karakter:** profesional, ringan, dan mudah dipindai saat memproses stok serta transaksi.
- **Palet:** teal untuk tindakan utama, mint untuk permukaan navigasi dan penanda pendukung, netral untuk teks dan dasar halaman. Warna status hanya digunakan untuk makna status.
- **Tipografi:** IBM Plex Sans yang sudah dipakai aplikasi, konsisten pada judul dan isi agar tabel serta formulir mudah dibaca.
- **Komposisi:** sidebar desktop; ringkasan operasional dan aktivitas aktual pada dashboard; tabel menjadi kartu pada layar sempit.
- **Motif:** teal menandai tindakan atau tujuan yang perlu perhatian; mint membingkai navigasi dan konteks sekunder.
- **Elevasi:** border halus sebagai pemisah utama. Shadow tipis hanya untuk permukaan card; sheet/dialog memakai elevasi lebih kuat.
- **Motion:** entrance halaman dan reveal konten pendukung yang singkat membantu orientasi; angka dashboard hanya menghitung saat halaman dibuka, dan sheet memberi umpan balik saat membuka/menutup. Seluruh motion non-esensial mengikuti `prefers-reduced-motion`.

## Token warna

| Token | Nilai | Penggunaan |
|---|---|---|
| `primary-50` | `#F0FAF8` | Latar teal yang sangat ringan |
| `primary-100` | `#DDF3EF` | Hover mint dan permukaan aktif ringan |
| `primary-200` | `#BDE7DF` | Border aksen |
| `primary-300` | `#8DD4C9` | Aksen dekoratif terbatas |
| `primary-400` | `#4FB8A9` | Aksen teal |
| `primary-500` | `#0F766E` | CTA dan state utama |
| `primary-600` | `#0A5E57` | Hover CTA |
| `primary-700` | `#07504A` | Teks/ikon aktif |
| `primary-800` | `#06413C` | Teal gelap |
| `primary-900` | `#04332F` | Kontras tinggi |
| `primary-950` | `#022521` | Teks teal tergelap |
| `secondary-50` | `#F2FAF8` | Sidebar dan highlight mint |
| `secondary-100` | `#E2F3EF` | Permukaan mint |
| `secondary-200` | `#CBEAE3` | Border/area mint |
| `secondary-300` | `#A9DBD2` | Aksen mint |
| `secondary-400` | `#7CC9BC` | Aksen mint gelap |
| `secondary-500` | `#55B5A7` | Aksen turquoise |
| `secondary-600` | `#3D998D` | Turquoise gelap |
| `secondary-700` | `#2D7C73` | Turquoise tua |
| `secondary-800` | `#215F59` | Teks mint gelap |
| `secondary-900` | `#174741` | Kontras tinggi |
| `secondary-950` | `#0E302C` | Kontras tertinggi |
| `neutral-50` … `neutral-950` | Skala netral di `src/app/globals.css` | Teks, border, dan permukaan |
| `background` | `#F4F8F7` | Latar aplikasi |
| `white` | `#FFFFFF` | Card dan dialog |
| `success` | `#16A34A` | Berhasil |
| `warning` | `#D97706` | Perlu perhatian |
| `warning-border` | `#B45309` | Batas card yang dapat diklik dengan status terlambat |
| `danger` | `#DC2626` | Error dan tindakan destruktif |

Teks normal minimal 4.5:1 dan teks besar minimal 3:1. Untuk permukaan teal gunakan teks putih; untuk permukaan mint gunakan `neutral-900` atau `primary-800`. Status selalu mempunyai label teks, bukan warna saja.

## Tipografi

Gunakan IBM Plex Sans yang sudah dimuat lewat `next/font/google`.

| Peran | Ukuran / line-height | Weight |
|---|---|---|
| H1 desktop | 36 / 44 px | 700 |
| H1 mobile | 30 / 38 px | 700 |
| H2 | 22 / 30 px | 600 |
| Body | 16 / 24 px | 400 |
| Small / label | 14 / 20 px | 400 / 500 |

## Spacing, radius, dan elevasi

- Spacing memakai kelipatan 4 px: 4, 8, 12, 16, 24, 32, 48, 64.
- Radius kontrol: 8 px. Card: 14 px. Bottom sheet: 16 px di sisi atas. Status label: 9999 px.
- Shadow card tipis; satu level tambahan hanya untuk dialog/sheet. Jangan menambah glow atau blur untuk permukaan biasa.
- Lebar konten Admin maksimum 1440 px; tabel memakai ruang yang tersedia, kartu menggantikan tabel sampai lebar 900 px.
- Sidebar desktop tetap terlihat mulai 681 px. Navigasi bawah dan safe area dipakai sampai 680 px.

## Komponen dan aksesibilitas

- Tombol utama memakai `primary-500` dengan teks putih, tinggi 40 px desktop dan minimal 44 px mobile.
- Input memakai latar putih, border netral, label terlihat, dan ring fokus teal.
- Card memakai permukaan putih, border mint/netral, dan shadow lembut.
- Sidebar memakai permukaan mint; item aktif memakai teal dan kontras yang cukup.
- Status persetujuan, pinjaman, selesai, penolakan, dan keterlambatan dibedakan melalui label dan warna semantik.
- Semua kontrol harus memiliki perilaku nyata, nama yang dapat diakses, state hover/fokus/disabled, dan dapat digunakan dengan keyboard.
- Tabel menyimpan header yang jelas pada desktop dan beralih menjadi card berlabel pada layar sempit.
