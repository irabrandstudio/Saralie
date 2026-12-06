# Rencana login dan akses modul SARALIE

Mengacu pada docs/superpowers/specs/2026-12-07-login-staf.md. Gunakan Node, SQLite, dan proxy HTTPS yang sudah berjalan.

- Uji undangan, hash kata sandi, masa sesi, hak admin, dan pencabutan. Implementasikan auth-server.cjs dan auth-db.cjs. Komponen baru menggunakan penyimpanan persisten di VPS.
- Uji proyeksi modul, penyimpanan per akun, dan konflik versi. Implementasikan access-data.cjs. Jangan kirim kumpulan data di luar izin akun. Pertahankan demo localhost.
- Hubungkan formulir publik dan formulir admin ke API. Terapkan izin pada navigasi, dashboard, pencarian, dan arsip pelamar. Uji dua peran dan tanpa sesi.
- Jalankan seluruh pengujian, dorong commit ke GitHub, ganti layanan statis dengan proxy dan server aplikasi, lalu periksa dari luar VPS.
