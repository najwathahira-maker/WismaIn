# WismaIn — Sistem Informasi Reservasi Wisma Wali Santri

Aplikasi web React + Vite dengan Supabase Auth (Google OAuth2 dan email/password), PostgreSQL, Storage privat, RBAC user/admin, reservasi, tiket/riwayat, dashboard pengelola, dan CI GitHub Actions.

## Fitur yang tersedia

- Landing page 100vh desktop dengan foto kampus dari aset yang diberikan.
- Satu halaman login untuk seluruh peran. Peran dibaca dari `profiles.role`, bukan pilihan login.
- Login Google OAuth2 dan email/password. Kolom username juga didukung melalui RPC `email_for_username`.
- Pengguna: cek kamar berdasar tanggal dan kapasitas, formulir reservasi, preview foto identitas, riwayat dan status.
- Admin: statistik, daftar reservasi dengan **nama wali dan nama mahasiswi**, detail/foto identitas, perubahan status, CRUD kamar.
- SQL schema, RLS, private Storage bucket `ktp-uploads`, enam seed kamar, validasi bentrok di database.
- GitHub Actions menjalankan build saat push/pull request.

## Menjalankan lokal

1. Install Node.js 20+.
2. Salin `.env.example` menjadi `.env`.
3. Isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` dari Supabase Project Settings → API.
4. Jalankan:

   ```bash
   npm install
   npm run dev
   ```

5. Buka alamat lokal yang ditampilkan Vite.

Tanpa konfigurasi Supabase, landing page dan form tetap dapat dilihat sebagai pratinjau, tetapi autentikasi dan penyimpanan data tidak aktif.

## Setup Supabase

1. Buat project di Supabase.
2. Buka SQL Editor dan jalankan seluruh isi `supabase/schema.sql`.
3. Pastikan bucket privat `ktp-uploads` terbentuk (schema membuatnya otomatis).
4. Authentication → URL Configuration: masukkan URL lokal `http://localhost:5173` dan URL deployment ke Site URL / Redirect URLs.
5. Authentication → Providers → Google: aktifkan Google, masukkan OAuth Client ID dan Client Secret dari Google Cloud Console. Tambahkan callback URL Supabase yang ditampilkan pada konfigurasi Google provider ke Authorized redirect URIs di Google Cloud.
6. Buat akun pertama melalui halaman login / sign-up yang diaktifkan sesuai kebijakan kampus (atau buat user dari Supabase Auth). Trigger otomatis membuat `profiles` dengan role `user`.
7. Promosikan akun pengelola menjadi admin lewat SQL Editor:

   ```sql
   update public.profiles set role='admin' where email='email-admin@kampus.ac.id';
   ```

   Ganti email dengan akun yang sudah pernah login. Jangan pernah menyediakan tombol atau form publik untuk mengubah role.
8. Isi `username` secara manual bila akun perlu login menggunakan username:

   ```sql
   update public.profiles set username='pengelola' where email='email-admin@kampus.ac.id';
   ```

## Struktur penting

- `src/main.jsx` — halaman, alur autentikasi, RBAC, reservasi, dashboard, CRUD.
- `src/style.css` — desain responsif emerald/teal.
- `src/supabase.js` — inisialisasi Supabase.
- `public/kampus-unida.webp` — foto kampus yang disertakan pada landing/login.
- `supabase/schema.sql` — tabel, trigger, RLS, bucket, seed.
- `.github/workflows/ci.yml` — CI build.

## Catatan implementasi / keamanan

- Frontend memakai Supabase anon key saja; jangan pernah menaruh `service_role` key di variabel `VITE_` atau kode browser.
- Foto identitas disimpan di bucket privat dan hanya pemilik/admin yang boleh membaca melalui signed URL.
- Status `pending`, `approved`, dan `checkin` mengunci kamar pada rentang tanggal. `rejected` dan `completed` tidak lagi memblokir tanggal.
- Trigger database memvalidasi kapasitas, status operasional, dan bentrok tanggal saat insert/update sehingga tidak hanya bergantung pada pengecekan browser.
- Untuk produksi, sebaiknya tambahkan proses pembatalan oleh pengguna, audit log admin, validasi dokumen yang lebih ketat, dan prosedur retensi/penghapusan foto identitas.
- Login pendaftaran email publik belum ditampilkan pada UI; akun user/admin dibuat melalui Supabase Auth atau alur pendaftaran terpisah yang disetujui pengelola. Ini menghindari pengunjung bebas membuat akun admin.
- Menu riwayat menyediakan aksi cetak halaman sebagai tiket sederhana; format tiket PDF/QR dapat dikembangkan lebih lanjut.

## CI/CD

GitHub Actions pada `.github/workflows/ci.yml` menjalankan `npm ci` dan `npm run build` untuk setiap push/pull request. Untuk deployment, hubungkan repository ke Vercel/Netlify dan masukkan dua environment variable Supabase di dashboard deployment.
