# QA Results — SARALIE build baru

**Status:** smoke inti selesai; satu temuan responsif (medium) tercatat. Bagian yang belum diuji tetap ditandai di checklist.
**Tanggal:** 6 Desember 2026 (Asia/Jakarta).
**Build/target:** `C:\Users\ASUS\OpenBot\Shared\SARALIE-Local`, `http://127.0.0.1:8770/?qa=1`.
**Metode:** OpenBot Browser, desktop 1424×900 dan mobile 375×844. Hanya data demo pada namespace QA; tidak mengubah kode.

## Gerbang build, seed, dan dashboard

| Pemeriksaan | Hasil aktual |
|---|---|
| Halaman & namespace | Halaman termuat di URL `?qa=1`. Storage menggunakan `saralie-local-qa-1-v1`, berbeda dari key `saralie-prototype-demo-v1` dan `saralie-local-qa-manager-v1`. |
| Modul/stylesheet | Setelah reload build terbaru, resource `theme.css`, `workspace.js`, `operations.js`, `feedback.js`, dan `shell.js` masing-masing berstatus HTTP 200. Snapshot terbaru tidak menunjukkan diagnostics/error. |
| Seed dashboard | 6 order terbuka, 2 terlambat, 4 stok rendah, 3 feedback baru. Label/demo dan data yang ditampilkan bersifat sintetis. |
| Drilldown | Klik KPI “Perlu perhatian” membuka daftar order dengan filter terlambat; terlihat 2 order (SO-26037 dan SO-26036). |
| Desktop visual | Dashboard dirender dengan KPI, grafik aktivitas, wilayah, sumber, tahap order, dan aktivitas tim; tidak tampak aset hilang atau dialog error pada snapshot akhir. |
| Mobile | 375×844: KPI dashboard tersusun vertikal dan dapat dibaca. Navigasi modul menjadi strip horizontal yang dapat digeser. Pada halaman Order, tabel melampaui lebar viewport dan kolom di sisi kanan terpotong dari tampilan awal. Lihat temuan R-01. |

## Alur yang dijalankan

### Order

1. Cari SO-26041 dan buka detail; detail menampilkan sumber Customer, kuantitas 4 pcs, nominal simulasi Rp96.000, tenggat dan catatan demo.
2. Klik `Lanjut ke Dikonfirmasi`; baris berubah menjadi Dikonfirmasi. Reload mempertahankan status tersebut.
3. Klik `Batalkan order` untuk SO-26041 lalu pilih batal pada konfirmasi; status tetap Baru pada run saat itu.
4. Untuk uji konfirmasi, buka detail SO-26036, klik `Batalkan order`, lalu terima dialog “Batalkan order demo SO-26036?”. Daftar menampilkan SO-26036 sebagai Dibatalkan. Seluruh perubahan kemudian direset di key QA.

### Tugas / kanban

- Papan menampilkan 6 tugas demo di kolom Backlog (1), To do (2), Doing (1), Blocked (1), Done (1).
- Filter Blocked + assignee Damar Aji menghasilkan satu kartu “Konfirmasi stok bahan demo”. Status kartu diubah dengan kontrol select memakai keyboard dan terlihat di Doing setelah reload. Order SO-26041 tetap Dikonfirmasi; alur tugas terpisah dari status order.
- Submit form tugas dengan judul kosong ditolak dan modal tetap terbuka. Pembuatan valid/edit belum diuji.

### Stok

- Tab Produk Jadi (2), Bahan Baku (3), Kemasan (3) terbuka. Sort “Rendah dahulu” mengurutkan Label SARALIE demo lebih dulu pada kategori Kemasan.
- Sabun SARALIE 100 g mulai dari 42 pcs. Mutasi Masuk +1 dengan alasan “Mutasi QA demo +1” menaikkan saldo menjadi 43 dan muncul di riwayat; saldo bertahan setelah reload.
- Percobaan Keluar 999 dengan alasan uji melebihi saldo tidak menyimpan; saldo tetap 42 pada snapshot setelah percobaan dan formulir masih terbuka. Pesan validasi tidak terbaca pada snapshot, jadi tampilan pesan belum dapat dinilai.

### Feedback dan testimoni

- Daftar berisi 6 feedback demo: 3 Baru, 2 Ditinjau, 1 Ditindaklanjuti; tidak ada identitas pelanggan nyata.
- F05: siapkan draf, ubah kutipan menjadi “Uji versi QA F05: aroma demo disetujui setelah pratinjau.”, simpan. Draf tanpa persetujuan tidak tayang dan kontrol tayang disabled.
- Centang persetujuan untuk versi persis, catat persetujuan, lalu tayangkan di galeri demo lokal. Status menjadi Tayang dan galeri menunjukkan 1 tayang dengan kutipan QA.
- Buka kelola testimoni dan pilih `Tarik tayangan / cabut izin`; galeri berubah ke 0 tayang dan empty state tampil. Setelah reload, detail menunjukkan riwayat izin dicabut.
- Percobaan terdahulu sebelum reload penuh sempat memperlihatkan status F01 Tayang tetapi galeri 0; hal tersebut tidak terulang pada build setelah semua asset termuat (F05 tampil/ditarik konsisten). Bukan temuan aktif pada snapshot terbaru.

### HR demo

- Direktori menunjukkan 10/10 persona; pencarian `Nara Putri` memberi satu hasil.
- Ringkasan kehadiran: 8 Hadir, 1 Dinas luar, 1 Izin, total 10.
- Permintaan cuti Sari Wulan disetujui dengan catatan “Catatan QA demo: keputusan tersimpan.”. Status Disetujui, catatan terlihat inline, dan jumlah menunggu turun dari 2 menjadi 1. Tidak ada data nyata yang dimasukkan.

## Temuan

### R-01 — Tabel Order tidak muat pada viewport mobile

**Severity:** Medium (penggunaan mobile terhambat untuk membaca kolom kanan tanpa interaksi tambahan).
**Reproduksi:** buka `http://127.0.0.1:8770/?qa=1`; ubah viewport ke 375×844; pilih Order; lihat tabel daftar.
**Hasil:** kolom No. Order, Sumber, Pemesan demo, Jumlah terlihat sebagian; kolom berikutnya melewati batas layar dan terpotong dari viewport. Tabel perlu perilaku responsif yang jelas (mis. area scroll horizontal yang terarah atau kartu ringkas).
**Status awal:** dapat direproduksi sebelum stylesheet terkini terambil. **Status retest:** lolos pada build setelah reload penuh; R-01 ditutup.

## Error dan batas pemeriksaan

- Snapshot akhir desktop dan mobile: `diagnostics: []`; tidak ada dialog error atau kegagalan runtime yang teramati selama skenario tercatat.
- Resource inti yang diukur setelah reload semua memberi HTTP 200. Ini bukan audit semua jaringan atau semua browser.
- Tidak dijalankan tablet, uji keyboard lengkap, tes aksesibilitas formal, validasi semua empty state/filter, maupun semua jalur formulir. Rincian ada di `qa-checklist.md`.

## Pemulihan data / bukti akhir

- Sebelum cleanup, hanya key `saralie-local-qa-1-v1` yang berisi perubahan QA. Key itu dihapus; key `saralie-prototype-demo-v1` dan `saralie-local-qa-manager-v1` tetap ada.
- Reload setelah cleanup menampilkan seed awal kembali: 6 order terbuka, 2 terlambat, 4 stok rendah, 3 feedback baru. Pemeriksaan akhir resource mencatat QA key tidak ada dan key storage lain tetap ada.
- File yang ditulis/diperbarui hanya dokumen QA ini dan `qa-checklist.md`; source code tidak diubah.

## Follow-up setelah integrasi shell / assets terbaru

**Diperiksa ulang:** 6 Desember 2026, setelah reload penuh pada `?qa=1`.

- `theme.css`, `design.css`, `shell.js`, `operations.js`, `feedback.js`, dan `workspace.js` semuanya dimuat dengan status HTTP 200.
- Navigasi Dashboard → Order → Tugas → Stok → Feedback → Tim berjalan; setiap modul menunjukkan konten yang sesuai. Snapshot pada tiap langkah tidak menunjukkan diagnostics.
- Dashboard desktop 1424×900 kembali menampilkan kartu KPI, grafik, wilayah pengiriman, distribusi sumber, tahap pesanan, dan aktivitas tim; tampilan pada screenshot tidak menunjukkan aset hilang.
- Di mobile 375×844, direktori Tim tampil sebagai kartu anggota. Pemeriksaan awal Order pada follow-up ini masih menampilkan tabel karena tab menyajikan stylesheet cache. R-01 kemudian diuji ulang setelah navigasi reload penuh; lihat bagian “Retest R-01 setelah perbaikan responsif” untuk hasil final (lolos).
- Seed dashboard tetap 6 order terbuka / 2 terlambat / 4 stok rendah / 3 feedback baru. Key `saralie-local-qa-1-v1` masih tidak ada setelah reload; key storage demo lain tetap ada.
- Ini adalah smoke navigasi dan visual ulang setelah integrasi terbaru. Alur mutasi/status/izin yang sudah dicatat di atas tidak diulang pada follow-up ini; tablet dan uji lainnya tetap belum diuji.


## Retest R-01 setelah perbaikan responsif

**Tanggal:** 6 Desember 2026. **Viewport halaman:** `window.innerWidth=375`, tinggi 844 px (driver screenshot menampilkan lebar gambar 360 px karena area scrollbar). **URL:** `http://127.0.0.1:8770/?qa=1`.

1. Hard reload awal masih mempertahankan stylesheet lama di tab (computed `.table`: `display: table`, `min-width: 680px`); screenshot masih memperlihatkan tabel melampaui viewport. Karena itu reload halaman sekali lagi melalui navigasi browser, lalu verifikasi CSSOM sebelum menilai fix.
2. Setelah reload tersebut, `design.css` dan `core.js` terambil HTTP 200. Pada lebar `innerWidth=375`, computed `.table` menjadi `display: block`, `min-width: 0px`; tangkapan layar memperlihatkan setiap order sebagai kartu dua kolom dengan label No. order, Sumber, Pemesan, Jumlah, Nilai pesanan, Tenggat, Wilayah, Status, dan Tindakan. Tidak ada kolom yang keluar dari kartu.
3. Buka Detail untuk SO-26041. Modal menampilkan sumber, pemesan demo, status, produk, jumlah/nilai, tanggal masuk, tenggat, dan catatan; seluruh isi serta tombol dapat dibaca pada layar mobile.
4. Tutup detail. Kembali ke daftar kartu dan field tetap tampil; SO-26041 tetap berstatus Baru. Snapshot akhir tidak menunjukkan diagnostics. Key `saralie-local-qa-1-v1` tetap tidak ada.

**Kesimpulan R-01:** perbaikan terverifikasi setelah reload mengambil stylesheet terbaru; daftar, detail, dan kembali berfungsi pada viewport 375×844. Tidak ada kode atau data demo yang diubah dalam retest ini.

