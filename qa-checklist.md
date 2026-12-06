# QA Checklist — SARALIE build baru

**Tujuan:** kriteria penerimaan manual untuk build SARALIE saat ini.
**Lingkungan:** OpenBot Browser, `http://127.0.0.1:8770/?qa=1`, data demo saja.
**Run:** 6 Desember 2026, Asia/Jakarta. Hasil aktual per run ada di `qa-results.md`.

## Pemeriksaan inti

- [x] Buka aplikasi di `?qa=1`; pastikan label demo dan seed awal.
- [x] Pastikan namespace QA terpisah dari storage preview biasa sebelum perubahan.
- [x] Periksa pemuatan `shell.js`, `operations.js`, `feedback.js`, `workspace.js` serta stylesheet baru.
- [x] Desktop smoke dan tinjauan visual dashboard.
- [x] Dashboard KPI: order terbuka, order terlambat, stok rendah, feedback baru; drilldown terlambat cocok dengan daftar.
- [x] Navigasi modul dashboard, order, tugas, stok, feedback, tim/HR.
- [x] Order: buka detail, jalankan satu transisi status, reload dan pastikan persistensi.
- [x] Order: batalkan dialog konfirmasi dan pastikan status tidak berubah; konfirmasi pembatalan order demo lain.
- [x] Tugas: filter status/penanggung jawab, ubah status melalui kontrol keyboard, reload; pastikan status order tidak ikut berubah.
- [x] Stok: kategori, urutan rendah dahulu, mutasi masuk +1 dengan alasan, riwayat, reload; coba pengeluaran melebihi saldo.
- [x] Feedback: alur testimoni draf → persetujuan kutipan final → tayang → cabut izin/tayangan; cek galeri lokal.
- [x] HR: direktori 10 persona demo, pencarian nama, ringkasan kehadiran, setujui cuti dengan catatan opsional.
- [x] Mobile 375 × 844: inspeksi dashboard dan order.
- [x] Setelah run, hapus hanya key QA dan verifikasi key storage lain tetap ada.

## Belum tercakup / perlu run lanjutan

- [ ] Tablet.
- [ ] Uji keyboard/fokus lengkap di semua modul.
- [ ] Validasi form tugas lengkap (buat/edit data valid dan spasi saja); baru uji judul kosong.
- [ ] Feedback baru lengkap untuk semua kategori/filter dan validasi form masukan.
- [ ] Ubah kutipan/kanal setelah persetujuan untuk membuktikan versi baru wajib izin baru.
- [ ] HR tolak cuti, validasi tanggal/alasan, serta persistensi catatan setelah reload.
- [ ] Semua empty state dan filter/kanal/status; QA ini hanya mencakup jalur yang dicatat.

## Kriteria penutupan

- [x] Catat hanya tindakan dan hasil yang diamati, dengan langkah reproduksi untuk temuan.
- [x] Bersihkan namespace QA tanpa mengubah storage demo lain dan verifikasi seed awal.
- [x] Jangan ubah source code atau data seed non-QA.
