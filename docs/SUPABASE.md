# Panduan Database Supabase — MobilitiQ

Tidak perlu install aplikasi/Docker apa pun. Supabase berjalan di cloud (gratis);
yang dibutuhkan hanya akun, browser, dan `npm install` biasa.

## 1. Buat project Supabase
1. Daftar/login di https://supabase.com lalu klik **New project**.
2. Isi nama project, **Database Password** (simpan), dan region terdekat (mis. Singapore).
3. Tunggu ±2 menit sampai project aktif.

## 2. Buat tabel
1. Buka **SQL Editor → New query**.
2. Salin seluruh isi `supabase/schema.sql`, tempel, klik **Run**.
3. Cek di **Table Editor**: harus ada 7 tabel (`users`, `ev_models`, `facilities`,
   `facility_service_tariffs`, `energy_tariffs`, `energy_tariff_histories`, `ev_incentive_policies`).

## 3. Hubungkan backend
1. Di Supabase: **Project Settings → API**. Salin **Project URL** dan **service_role key**.
2. Buat file `backendQ/.env` (salin dari `backendQ/.env.example`) dan isi:
   ```
   SUPABASE_URL=https://xxxx.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=eyJ...
   ```
   `service_role` bersifat rahasia: hanya di backend, jangan di-commit, jangan di frontend.
3. Install dependensi: `npm run install:all` (atau `npm --prefix backendQ install`).

## 4. Isi data awal
```
npm --prefix backendQ run db:seed
```
Perintah ini memindahkan isi `backendQ/data/*.json` (akun demo, katalog EV, fasilitas, tarif, insentif)
ke Supabase. Aman dijalankan ulang (upsert, tidak menggandakan data).

## 5. Jalankan seperti biasa
```
npm run dev
```
Log backend akan menampilkan `[DB] Terhubung ke Supabase`. Mulai saat ini semua perubahan
dari halaman Mitra/Superadmin tersimpan di Supabase (lihat di **Table Editor**).

## Registrasi akun (PBI 15)
- Halaman pendaftaran: `/register`. API: `POST /api/v1/auth/register`.
- Akun baru disimpan ke tabel `users` di Supabase dan kata sandinya di-hash (scrypt + salt acak); teks asli tidak pernah disimpan.
- Jika penyimpanan ke Supabase gagal, pendaftaran dibatalkan (HTTP 503) sehingga tidak ada akun "hantu".
- Jika Anda **sudah** menjalankan `schema.sql` versi lama, jalankan sekali `supabase/migrations/002_users_registration_constraints.sql` untuk menambah constraint tabel `users`.
- Cek koneksi: `GET /api/v1/health` menampilkan `"storage": "supabase"` bila terhubung (atau `"local-json"` bila tidak).

## Sudah pernah menjalankan schema.sql versi lama?
Jalankan ulang **seluruh** `supabase/schema.sql` di SQL Editor (aman diulang, hanya menambah yang belum ada).
Versi terbaru menambah tabel `facility_operational_statuses`, `home_chargers`, `ev_purchase_plans`, `simulation_history`
dan kolom `facilities.owner_mitra_id`. Setelah itu jalankan lagi `npm --prefix backendQ run db:seed`.

## Cara kerja singkat
- `SUPABASE_*` terisi → data dimuat dari Supabase saat server start, perubahan disinkronkan ke database.
- `SUPABASE_*` kosong → otomatis memakai file JSON lokal (perilaku lama). Unit test tetap berjalan offline.
- RLS aktif tanpa policy: key `anon` tidak bisa membaca tabel; hanya backend (service_role) yang bisa.

## Pemecahan masalah
| Pesan | Penyebab / solusi |
|---|---|
| `Gagal membaca tabel "..."` | `schema.sql` belum dijalankan, atau URL/key salah. |
| `Gagal menyimpan ke Supabase (...)` | Cek koneksi internet; data tetap tampil di memori tapi belum tersimpan. |
| `permission denied for table ...` | Jalankan `supabase/migrations/003_grant_service_role.sql` di SQL Editor (memberi hak akses ke role backend). |
| `Invalid path specified in request URL` | `SUPABASE_URL` salah: harus `https://xxxx.supabase.co` saja, tanpa `/rest/v1/`. |
| Project free tidak aktif | Project Supabase gratis di-pause setelah ±1 minggu tidak dipakai; klik **Restore** di dashboard. |
