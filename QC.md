# Hasil uji penerimaan SARALIE

Prototipe lokal · 6 Desember 2026 · Data fiktif

Sepuluh pemeriksaan berikut lulus untuk versi yang dikirim. Pengujian mencakup tindakan di browser dan 17 pengujian otomatis untuk transaksi, penyimpanan, serta izin testimoni.

| No. | Pemeriksaan | Bukti kelulusan |
|---|---|---|
| 1 | Membuka aplikasi | Halaman utama dan 12 berkas CSS/JavaScript berhasil dimuat dari localhost. Keenam layar dapat dibuka tanpa galat yang dilaporkan browser saat pemeriksaan akhir. |
| 2 | Kesesuaian desain dan layar kecil | Pada lebar 1440 piksel, sidebar 240 piksel dan kartu pertama cocok posisi serta ukurannya dengan referensi. Posisi vertikal grafik berbeda 1 piksel. Pada lebar 375 piksel, sembilan isian order, tombol detail, dan tombol kembali dapat dijangkau. |
| 3 | Angka dashboard | Klik keempat ringkasan membuka daftar yang sesuai. Data awal menghasilkan 6 order terbuka, 2 terlambat, 4 barang berstok rendah, dan 3 masukan baru. |
| 4 | Pesanan | Order dari butik dapat dibuat, dicari, dikonfirmasi, dan ditandai dikirim. Dialog pembatalan diuji dengan kedua pilihan. |
| 5 | Kanban | Tugas terkait order dapat dipindah tanpa mengubah status order. Seret kartu ke kolom Blocked, lalu saring berdasarkan status dan penanggung jawab untuk menemukan kembali kartu itu. |
| 6 | Persediaan | Mutasi manual untuk order lima sabun menurunkan saldo dari 42 menjadi 37 dan tercatat sekali. Upaya mengeluarkan 999 sabun ditolak dengan saldo serta riwayat tetap sama. Satuan pecahan dan satuan utuh juga diuji. |
| 7 | Masukan dan testimoni | Masukan bintang tiga tetap internal. Kutipan positif dengan izin untuk satu kanal muncul pada pratinjau kanal itu. Pencabutan izin menghapus kutipan dari pratinjau. |
| 8 | Tim dan cuti | Pencarian menemukan anggota yang sesuai. Keputusan atas satu cuti tersimpan bersama catatan dan dapat dibaca kembali setelah halaman dimuat ulang. Jumlah permohonan menunggu turun dari 2 menjadi 1. |
| 9 | Penyimpanan | Pengujian otomatis memeriksa penyimpanan lokal, penanganan kegagalan tulis dan konflik antartab. Transaksi yang gagal tidak ditampilkan sebagai berhasil. |
| 10 | Alur lintas modul | Satu order butik diikuti dari pembuatan ke tugas, pengiriman, dan pengeluaran stok terkait. Pengujian menggunakan penyimpanan terpisah. Halaman utama diperiksa kembali dengan angka awalnya. |

### Uji tambahan pengadaan dan omzet

Pada target 160 pcs, saldo 40 pcs tidak memicu PO. Saldo 39 pcs menghasilkan satu PO 121 pcs. Perubahan saldo berikutnya memperbarui PO yang menunggu konfirmasi, tanpa menduplikasi pembelian. Penerimaan yang sudah tercatat tidak bisa diterapkan dua kali.

Uji browser juga mengganti target menjadi 200 saat saldo 42. Aplikasi membuat PO 158 pcs, mengizinkan konfirmasi lokal, lalu mencatat penerimaan. Pada data contoh awal, total seluruh kanal sebesar Rp4.711.000 berasal dari lima order selesai. Impor satu PO Instagram selesai senilai Rp98.000 mengubah total menjadi Rp4.809.000 dan PO muncul di rincian Instagram. Pengujian ini memakai ruang QA terpisah.

### Uji arsip pelamar

Di browser QA, arsip berhasil dibuka, diisi profil fiktif Ayu Demo dengan satu PDF, lalu dikunci. Sandi yang salah tidak membuka data. Setelah halaman dimuat ulang dan sandi yang benar dimasukkan, profil dan nama file CV kembali tersedia. Tes otomatis memvalidasi batas ukuran serta awalan berkas PDF dan memastikan biodata serta byte CV bisa didekripsi hanya dengan sandi yang benar.

Pada versi gabungan, perubahan status Ayu Demo menjadi Ditinjau tersimpan bersama PDF. CV contoh berhasil diunduh dari browser. Formulir telah diuji ulang setelah perbaikan pada penyimpanan profil yang diedit.

### Uji email kemitraan

Pengujian membuka profil distributor dan affiliate fiktif. Subjek draf distributor yang diubah tetap tersimpan setelah halaman dimuat ulang. Tombol unduh menghasilkan draf EML berisi surat penawaran dan draf perjanjian dalam dua lampiran UTF-8. Pengujian memeriksa isi kedua lampiran dan alamat tujuan, tanpa mengirim ke penerima. Seluruh 31 pengujian otomatis versi gabungan lulus.

### Temuan yang diperbaiki

Daftar order sempat terpotong di ponsel. Versi akhir memakai kartu berlabel pada layar sempit. QA membuka detail SO-26041 pada ukuran 375 × 844, menutupnya, lalu memeriksa kembali seluruh kolom serta status order.

### Bukti dan cakupan

- [Laporan skenario browser dan uji ulang ponsel](qa-results.md)
- [Tampilan referensi](bukti-qc/referensi-1440.png), [hasil desktop](bukti-qc/dashboard-1440.png), [perbandingan bertumpuk](bukti-qc/perbandingan-1440.png), dan [hasil ponsel](bukti-qc/dashboard-390.png)
- [Cara menjalankan serta mencoba transaksi](README.md)

Uji tampilan dilakukan di Chromium dengan ukuran layar desktop dan ponsel. Safari pada iPhone fisik belum diuji. Setiap browser menyimpan data demonya sendiri. Izin testimoni dan tampilan per kanal diuji melalui simulasi lokal. Login bersama, publikasi ke kanal nyata, dan pengujian produksi berada pada tahap berikutnya.
