# Login staf SARALIE

Saat seseorang membuka cobacoba.system.saralie.id, server menampilkan halaman Masuk. Setelah email dan kata sandi cocok dengan akun aktif, server membuka dashboard. Pemeriksaan juga berlaku ketika pengunjung membuka alamat modul dan berkas aplikasi secara langsung.

Pemilik memilih login dengan email dan kata sandi. Pilihan lain yang dipertimbangkan adalah mengirim kode sekali pakai setiap kali masuk, yang memerlukan layanan email aktif. Email admin pertama diberikan oleh pemilik melalui percakapan dan dikonfigurasi secara privat saat pemasangan. Kata sandi pertama dimasukkan melalui formulir rahasia.

Admin memasukkan email staf untuk membuat tautan undangan sekali pakai yang berlaku 24 jam. Admin menyalin dan membagikannya secara pribadi. Staf membuka undangan, memilih kata sandi, lalu masuk. Admin dapat menonaktifkan akun untuk mengakhiri semua sesinya atau membuat tautan baru jika staf lupa kata sandi. Pendaftaran hanya melalui undangan. Admin memilih modul satu per satu untuk setiap staf, baik saat mengundang maupun setelah akun aktif. Semua modul pada akun staf baru dimulai tanpa izin. Server membatasi akses data dan tindakan sesuai izin. Ringkasan dan pencarian hanya mengambil data yang boleh dibaca. Pengelolaan akun hanya tersedia bagi admin.

Server menyimpan akun, undangan, dan sesi pada penyimpanan persisten. Kata sandi disimpan sebagai hash bergaram. Sesi menggunakan cookie HTTPS, akses kedaluwarsa, dan percobaan masuk berulang dibatasi. Data contoh digunakan untuk pengujian. Data browser lama tidak diimpor otomatis ke akun mana pun. CV tetap memakai sandi arsip tersendiri.

Sebelum rilis, uji akses anonim, login benar dan salah, pemakaian ulang undangan, pemisahan hak admin dan staf, perubahan izin modul, akses langsung ke data tanpa izin, penonaktifan sesi, dan keluar. Setelah rilis, uji halaman masuk dan pemblokiran akses langsung pada subdomain publik.
