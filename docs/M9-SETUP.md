# Aktivasi Originals, Notifikasi, dan Panel Admin M9

Status: kode M9 sudah ada di `main`. Yang tersisa adalah konfigurasi oleh founder. M9 menambah satu migrasi (`0007`), dan migrasi itu berjalan otomatis saat build Vercel. Isinya hanya penambahan: tabel `notifications`, `byok_models`, dan `byok_model_prefs`, serta beberapa kolom baru. Tidak ada data lama yang diubah atau dihapus.

M9 menghadirkan:
- **Katalog Originals.** Halaman `/originals` dan `/originals/[slug]` bisa dibuka tanpa login dan diindeks mesin pencari. Modul contoh gratis bisa dibaca siapa saja yang sudah login. Pengguna Gratis membuka sisanya dengan membeli satuan (akses selamanya) atau upgrade. Pro dan Pro BYOK langsung membuka semuanya.
- **Notifikasi.**
  - Lonceng di bilah atas: Unbook selesai, lencana baru, naik level, dan pengingat.
  - Email lewat Resend: Unbook selesai, kartu jatuh tempo, streak terancam, ringkasan mingguan, dan pengingat perpanjangan.
  - Pengaturan → Notifikasi untuk menyalakan atau mematikan tiap jenis email.
- **Panel admin `/admin`**, hanya untuk admin:
  - dasbor angka;
  - kelola pengguna (beri paket sementara, nonaktifkan);
  - model AI dan daftar model BYOK;
  - Originals dan editor modul;
  - katalog minat, domain, lencana, misi, dan paket;
  - laporan hak cipta;
  - Unbook gagal.

  Setiap perubahan oleh admin tercatat di `audit_logs`.
- **Pilihan model BYOK.** Pengguna Pro BYOK memilih model dari daftar yang diizinkan admin, terpisah untuk menulis modul dan untuk mentor. Tanpa pilihan, aplikasi memakai model bawaan dari `ai_task_configs`.

## 1. Jadikan diri Anda admin

1. Di Vercel (*Project → Settings → Environment Variables*, Production), isi `ADMIN_EMAILS` dengan email yang Anda pakai untuk masuk ke Unbookin. Bila lebih dari satu, pisahkan dengan koma.
2. Redeploy, lalu **keluar dan masuk lagi**. Peran admin diberikan saat masuk.
3. Buka menu profil di kanan atas. Tautan **Admin** sekarang muncul. Pengguna lain yang membuka `/admin` hanya melihat halaman 404.

## 2. Email lewat Resend

1. Di dashboard Resend, buka *Domains → Add Domain* dan tambahkan `unbookin.com`. Lalu salin catatan DNS (SPF, DKIM) yang diberikan Resend ke pengelola DNS domain Anda. Tunggu sampai statusnya **Verified**.
2. Buka *API Keys → Create API Key* dengan izin *Sending access*.
3. Isi di Vercel:

   | Nama | Nilai |
   | --- | --- |
   | `RESEND_API_KEY` | API key dari Resend (rahasia) |
   | `EMAIL_FROM` | `Unbookin <halo@unbookin.com>` (alamat dengan domain yang sudah terverifikasi) |
   | `NOTIFY_UNSUBSCRIBE_SECRET` | teks acak panjang, buat dengan perintah di bawah |

   Untuk `NOTIFY_UNSUBSCRIBE_SECRET`, jalankan perintah ini di komputer sendiri:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
   ```

   Jangan isi `RESEND_BASE_URL`. Variabel itu hanya dipakai tes.
4. Redeploy.

Selama salah satu dari tiga nilai ini kosong, email tidak dikirim. Aplikasi tetap berjalan normal dan notifikasi di lonceng tetap muncul. Kalau `NOTIFY_UNSUBSCRIBE_SECRET` diganti, tautan berhenti berlangganan di email lama tidak berlaku lagi.

Jadwal email berjalan lewat Inngest setiap jam, memakai zona waktu tiap pengguna:
- kartu jatuh tempo pukul 07.00, hanya bila ada 5 kartu atau lebih;
- streak terancam pukul 19.00;
- ringkasan mingguan pada Minggu pukul 20.00;
- pengingat perpanjangan 7 hari dan 1 hari sebelum paket berakhir.

Fungsinya (`notify-schedule`) otomatis terdaftar di Inngest setelah deploy. Cek di dashboard Inngest bahwa fungsi itu muncul.

> Catatan: tautan berhenti berlangganan langsung berlaku saat dibuka. Beberapa layanan email kantor memindai tautan secara otomatis, jadi ada kemungkinan kecil email tertentu ikut dimatikan tanpa sengaja. Pengguna bisa menyalakannya lagi di Pengaturan → Notifikasi.

## 3. Originals pertama

1. **Unggah naskah sebagai pengguna biasa.** Masuk dengan akun admin, lalu unggah naskah lewat menu Unbook seperti biasa. Unbook Engine memakai `ai_task_configs`, jadi pastikan baris-baris itu sudah terisi seperti di M3.
2. **Buat Original.** Buka `/admin/originals`, lalu buat Original baru: slug, judul, penulis, minat, harga, deskripsi, dan jumlah modul contoh gratis.
3. **Lampirkan naskah.** Di halaman detail Original, pilih naskah yang tadi Anda unggah, lalu klik lampirkan. Engine memproses naskah itu menjadi modul.
4. **Sunting modul bila perlu.** Gunakan editor modul. Isi yang tidak sesuai format ditolak dengan pesan yang jelas.
5. **Terbitkan.** Original hanya bisa diterbitkan bila Unbook-nya berstatus siap. Setelah terbit, Original tampil di `/originals` dan di sitemap.

Sampul (opsional): isi `S3_PUBLIC_URL` dengan URL publik bucket R2. Tanpa nilai ini, kartu Original memakai latar warna bawaan.

Pembelian satuan memakai jalur Midtrans dari M8. Tidak ada pengaturan baru di Midtrans: notification URL yang sama menangani pembelian Original.

## 4. Model BYOK

1. Buka `/admin/model-ai` dan tambahkan model yang boleh dipilih pengguna BYOK, untuk dua kategori: **menulis modul** dan **mentor**.
2. ID model ditulis persis seperti di OpenRouter, misalnya `vendor/nama-model`. Urutan dan status aktif bisa diatur di halaman yang sama.
3. Pengguna Pro BYOK lalu memilih model di Pengaturan → Model AI. Model yang dinonaktifkan admin otomatis kembali ke bawaan.

## 5. Cek manual setelah deploy

- [ ] `/originals` terbuka tanpa login. Original yang belum terbit tidak muncul.
- [ ] Dengan akun Gratis: modul contoh terbuka, modul berikutnya menampilkan tawaran beli atau upgrade.
- [ ] Beli satu Original dengan VA sandbox. Setelah lunas, semua modulnya terbuka.
- [ ] Lonceng menampilkan notifikasi saat Unbook selesai, dan tanda belum dibaca hilang setelah dibuka.
- [ ] Email "Unbook selesai" sampai ke kotak masuk, bukan ke spam. Tautan berhenti berlangganan bekerja.
- [ ] Pengaturan → Notifikasi: matikan satu jenis email, muat ulang halaman, statusnya tetap mati.
- [ ] `/admin` terbuka untuk Anda, dan 404 untuk akun lain.
- [ ] Beri paket sementara ke akun uji, lalu cek di akun itu bahwa paketnya aktif.

## Yang dibuktikan tes otomatis, dan yang tidak

Tes E2E (layar 375px, terang dan gelap) memakai Resend, Midtrans, dan OpenRouter **palsu** di komputer lokal. Tes ini membuktikan:
- alur katalog, akses, pembelian, lonceng, pengaturan, berhenti berlangganan, dan panel admin bekerja;
- data tersimpan benar dan tercatat di audit;
- pengguna tidak bisa melihat data pengguna lain.

Tes tidak membuktikan:
- email benar-benar terkirim dan tidak masuk spam (itu bergantung pada DNS domain);
- pembayaran sandbox Midtrans sungguhan;
- jadwal Inngest berjalan tepat waktu di production.

Ketiganya dicek lewat daftar manual di atas.
