# SARALIE · Ruang kerja operasional

## Akses staf di situs uji

Buka [halaman masuk SARALIE](https://cobacoba.system.saralie.id/login). Admin dapat mengelola akun di [halaman akun anggota](https://cobacoba.system.saralie.id/admin). Untuk menambah staf, isi email, pilih modul, lalu salin tautan undangan dan bagikan langsung kepada orang tersebut. Tautan hanya dapat dipakai sekali selama 24 jam. Staf menentukan kata sandinya sendiri.

Admin dapat mengubah izin, menonaktifkan akun, dan membuat tautan pengaturan ulang kata sandi staf. Login membatasi akses pada server. Data operasional uji disimpan per akun. Arsip CV tetap terenkripsi di browser dan menggunakan sandi arsip tersendiri. Data dari demo localhost tidak diimpor otomatis.

Konfigurasi VPS berada di `deploy/compose.yaml`. Layanan HTTPS meneruskan permintaan ke server akun. Volume `accounts` berisi akun, izin, sesi, dan ruang kerja. Pertahankan volume ini saat memperbarui kode. Untuk demo lokal lama, ikuti langkah di bawah.

[Buka aplikasi di localhost](http://127.0.0.1:8770/).

Jika server sudah berhenti, jalankan **Mulai SARALIE.cmd** dari folder hasil ekstraksi pada Windows dengan Node.js terpasang. Alternatif lintas platform adalah menjalankan `node server.js` di folder ini. Biarkan proses berjalan selama menggunakan aplikasi. Server hanya mendengarkan di alamat loopback. Semua perubahan demo berada di penyimpanan browser untuk alamat yang sedang dibuka.

## Coba satu pekerjaan dari awal hingga selesai

1. Dari Dashboard, buka **Perlu perhatian**. Pada data awal ada enam order aktif dan dua melewati tenggat. Buka salah satu nomor order untuk melihat tahap dan tenggat.
2. Tambahkan order Butik untuk lima sabun SARALIE 100 g, lalu catat tugas penyiapan yang menunjuk nomor order itu. Pindahkan kartu tugas ke Doing. Periksa bahwa tahap pesanan tetap sama.
3. Buka Stok dan catat lima sabun keluar disertai alasan. Pada data awal, saldo akan berubah dari 42 menjadi 37 pcs. Buka riwayat untuk melihat mutasinya.
4. Dari Feedback, tinjau masukan setelah pemakaian. Untuk masukan positif, siapkan kutipan, tentukan nama tampilan dan kanal, catat izin versi final lalu periksa tayangannya pada pratinjau lokal. Coba tarik izin dan lihat kembali galeri.
5. Di Tim, cari anggota, lihat ringkasan kehadiran, lalu putuskan satu cuti dengan catatan. Muat ulang aplikasi dan periksa hasil yang telah disimpan.

## Pengadaan dan omzet kanal

Di **Pengadaan → Minimum & target**, setiap barang menampilkan minimum gudang, saldo, kekurangan, satuan dan pemasok. Minimum juga dipakai oleh kartu Stok rendah di Dashboard. Ubah nilai per barang dari **Atur stok**. Tiga pemasok awal dan semua kontak mereka merupakan contoh fiktif.

Untuk sabun, contoh target penjualan 30 hari adalah 160 pcs. Kamu bisa mengganti target atau menyalin jumlah terjual dari order berstatus Dikirim dan Selesai selama 30 hari pada tanggal simulasi. Pada saldo 40 pcs tepat, pesanan otomatis belum dibuat. Pada saldo 39 pcs, sistem membuat satu PO lokal sebanyak 121 pcs. Jumlah itu mengisi kembali hingga nilai terbesar di antara target penjualan dan minimum gudang. Selama PO menunggu konfirmasi, jumlah menyesuaikan perubahan dan PO ditutup bila pemicu hilang. Setelah dikonfirmasi, jumlahnya tetap. Penerimaan penuh menambahkan satu mutasi masuk yang menunjuk nomor PO. Pengiriman ke pabrik belum diintegrasikan.

Di **Omzet**, buka **Lihat PO** untuk memeriksa transaksi penyusun nilai tiap kanal. Filter tanggal mengikuti tanggal order. Omzet bruto menghitung nilai PO penjualan berstatus Selesai. Order yang masih diproses, pembatalan, dan pembelian maklon tidak menambah omzet. Nomor referensi dan kanal bisa diisi saat membuat order atau diubah di detail order. Order tanpa atribusi masuk kelompok Belum dicatat.

Untuk mencoba impor, pilih **Impor PO dari CSV** dan pilih [contoh CSV](contoh-po-sosial.csv). Satu baris mewakili satu PO satu produk. Kolom menggunakan pemisah koma dan nilai rupiah bilangan bulat. Impor ulang melewati PO dengan nomor dan kanal yang sama. Jika isi nominal atau produk berbeda, impor berhenti sebelum menyimpan perubahan. Untuk mengubah tahap PO yang sudah ada, gunakan menu Order. Integrasi langsung akun media sosial memerlukan sumber pesanan dan akun yang dipilih perusahaan.

## Pelamar affiliate dan kemitraan

Buka **Pelamar affiliate**, tentukan sandi arsip (minimal 12 karakter), lalu pilih **Muat contoh** untuk mencoba profil Ayu Demo beserta CV PDF. Tambahkan pelamar melalui formulir atau pilih **Edit** untuk mengubah status dan mengganti CV. PDF maksimal 5 MiB. **Unduh CV** menyimpan salinan PDF biasa dan **Kunci arsip** menutup tampilan data. Arsip terenkripsi tersimpan di browser yang membuatnya. Setelah halaman dimuat ulang, masukkan kembali sandi yang sama. Simpan sandi secara pribadi karena aplikasi tidak bisa memulihkannya.

Di **Kemitraan**, pilih distributor atau affiliate, siapkan subjek dan isi email, lalu tinjau surat penawaran serta draf perjanjian kerja sama. File EML merupakan draf email dengan dua lampiran. Buka di aplikasi email yang mendukung file EML, periksa alamat pengirim dan penerima, lalu kirim secara manual. Jika memakai tombol untuk membuka aplikasi email standar, unduh dan tambahkan lampiran secara manual. Masukkan harga, komisi, periode, dan syarat yang memang telah disetujui perusahaan sebelum mengirim.

## Data dan batas penggunaan

Tanggal simulasi untuk menghitung tenggat adalah **6 Desember 2026**. Waktu aktivitas baru mengikuti jam perangkat. Dashboard awal menggunakan 12 pesanan, empat kanal, 10 anggota fiktif dan data persediaan contoh. Saldo dikurangi melalui mutasi manual. Galeri testimoni mensimulasikan tampilan untuk kanal terpilih pada perangkat yang sama.

Versi ini menggunakan HTML, CSS, JavaScript dan server berkas Node.js, sesuai tahap prototipe lokal di TRD. Penyimpanan per browser berarti pengguna lain atau perangkat lain memiliki data masing-masing. Akun staf, otorisasi server, pencadangan pusat dan integrasi kanal penjualan termasuk tahap sistem bersama. Gunakan identitas dan masukan fiktif selama pengujian.

QA memakai alamat dengan parameter `?qa=1` agar transaksi pemeriksaan terpisah dari data demo utama.
