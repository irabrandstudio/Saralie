'use strict'
const seed = {
  orders: [
    {
      id: 'SO-26041',
      region: 'Jakarta',
      source: 'Customer',
      buyer: 'Pelanggan Demo 01',
      date: '2026-12-06',
      due: '2026-12-06',
      status: 'Baru',
      qty: 4,
      total: 96000,
      product: 'Sabun SARALIE 100 g',
      note: 'Pesanan contoh dari pelanggan.'
    },
    {
      id: 'SO-26040',
      region: 'Bandung',
      source: 'Affiliate',
      buyer: 'Mitra Demo A',
      date: '2026-12-05',
      due: '2026-12-07',
      status: 'Dikonfirmasi',
      qty: 12,
      total: 276000,
      product: 'Sabun SARALIE 100 g',
      note: 'Kode referal DEMO-A.'
    },
    {
      id: 'SO-26039',
      region: 'Surabaya',
      source: 'Butik',
      buyer: 'Butik Contoh Melati',
      date: '2026-12-05',
      due: '2026-12-06',
      status: 'Disiapkan',
      qty: 24,
      total: 528000,
      product: 'Sabun SARALIE 100 g',
      note: 'Paket contoh untuk rak butik.'
    },
    {
      id: 'SO-26038',
      region: 'Jakarta',
      source: 'Distributor',
      buyer: 'Distributor Demo Utama',
      date: '2026-12-04',
      due: '2026-12-06',
      status: 'Dikonfirmasi',
      qty: 80,
      total: 1680000,
      product: 'Sabun SARALIE 100 g',
      note: 'Simulasi pesanan grosir.'
    },
    {
      id: 'SO-26037',
      region: 'Jakarta',
      source: 'Customer',
      buyer: 'Pelanggan Demo 02',
      date: '2026-12-04',
      due: '2026-12-05',
      status: 'Dikirim',
      qty: 2,
      total: 50000,
      product: 'Sabun SARALIE 100 g',
      note: 'Siap diserahkan pada demo.'
    },
    {
      id: 'SO-26036',
      region: 'Bandung',
      source: 'Affiliate',
      buyer: 'Mitra Demo B',
      date: '2026-12-03',
      due: '2026-12-04',
      status: 'Baru',
      qty: 6,
      total: 141000,
      product: 'Sabun SARALIE 100 g',
      note: 'Pesanan contoh untuk simulasi.'
    },
    {
      id: 'SO-26035',
      region: 'Yogyakarta',
      source: 'Butik',
      buyer: 'Butik Contoh Pagi',
      date: '2026-12-02',
      due: '2026-12-04',
      status: 'Selesai',
      qty: 18,
      total: 396000,
      product: 'Sabun SARALIE 100 g',
      note: 'Sampel order selesai.'
    },
    {
      id: 'SO-26034',
      region: 'Surabaya',
      source: 'Distributor',
      buyer: 'Distributor Demo Selatan',
      date: '2026-12-01',
      due: '2026-12-03',
      status: 'Selesai',
      qty: 60,
      total: 1320000,
      product: 'Sabun SARALIE 100 g',
      note: 'Transaksi simulasi.'
    },
    {
      id: 'SO-26033',
      region: 'Jakarta',
      source: 'Customer',
      buyer: 'Pelanggan Demo 03',
      date: '2026-11-30',
      due: '2026-12-02',
      status: 'Dibatalkan',
      qty: 1,
      total: 25000,
      product: 'Sabun SARALIE 100 g',
      note: 'Dibatalkan pada simulasi.'
    },
    {
      id: 'SO-26032',
      region: 'Bandung',
      source: 'Affiliate',
      buyer: 'Mitra Demo C',
      date: '2026-11-29',
      due: '2026-12-01',
      status: 'Selesai',
      qty: 10,
      total: 235000,
      product: 'Sabun SARALIE 100 g',
      note: 'Transaksi contoh.'
    },
    {
      id: 'SO-26031',
      region: 'Jakarta',
      source: 'Butik',
      buyer: 'Butik Contoh Senja',
      date: '2026-11-28',
      due: '2026-11-30',
      status: 'Selesai',
      qty: 30,
      total: 660000,
      product: 'Sabun SARALIE 100 g',
      note: 'Transaksi contoh.'
    },
    {
      id: 'SO-26030',
      region: 'Yogyakarta',
      source: 'Distributor',
      buyer: 'Distributor Demo Barat',
      date: '2026-11-27',
      due: '2026-11-29',
      status: 'Selesai',
      qty: 100,
      total: 2100000,
      product: 'Sabun SARALIE 100 g',
      note: 'Transaksi contoh.'
    }
  ],
  tasks: [
    {
      id: 'T-01',
      title: 'Cek label batch demo',
      desc: 'Periksa keterbacaan label kemasan contoh.',
      status: 'To do',
      priority: 'Tinggi',
      assignee: 'Nara Putri',
      due: '2026-12-07',
      order: 'SO-26039'
    },
    {
      id: 'T-02',
      title: 'Siapkan order butik',
      desc: 'Pastikan jumlah simulasi sesuai catatan.',
      status: 'Doing',
      priority: 'Sedang',
      assignee: 'Bima Satria',
      due: '2026-12-06',
      order: 'SO-26039'
    },
    {
      id: 'T-03',
      title: 'Tinjau feedback aroma',
      desc: 'Catat tema masukan untuk diskusi tim.',
      status: 'Backlog',
      priority: 'Rendah',
      assignee: 'Sari Wulan',
      due: '2026-12-10',
      order: ''
    },
    {
      id: 'T-04',
      title: 'Konfirmasi stok bahan demo',
      desc: 'Perlu keputusan atas selisih stok simulasi.',
      status: 'Blocked',
      priority: 'Tinggi',
      assignee: 'Damar Aji',
      due: '2026-12-08',
      order: ''
    },
    {
      id: 'T-05',
      title: 'Rangkum kebutuhan demo',
      desc: 'Rangkuman singkat untuk review prototype.',
      status: 'Done',
      priority: 'Sedang',
      assignee: 'Nara Putri',
      due: '2026-12-05',
      order: ''
    },
    {
      id: 'T-06',
      title: 'Rapikan daftar order contoh',
      desc: 'Cek sumber order Customer dan Affiliate.',
      status: 'To do',
      priority: 'Sedang',
      assignee: 'Bima Satria',
      due: '2026-12-08',
      order: 'SO-26040'
    }
  ],
  stock: [
    {
      id: 'FG01',
      name: 'Sabun SARALIE 100 g',
      category: 'Produk Jadi',
      qty: 42,
      unit: 'pcs',
      min: 50,
      loc: 'Rak Produk A',
      moves: [
        {
          date: '2026-12-06',
          type: 'Keluar',
          qty: 4,
          reason: 'Simulasi order SO-26041'
        },
        {
          date: '2026-12-05',
          type: 'Masuk',
          qty: 20,
          reason: 'Penerimaan stok demo'
        }
      ]
    },
    {
      id: 'RM01',
      name: 'Basis sabun demo',
      category: 'Bahan Baku',
      qty: 8.5,
      unit: 'kg',
      min: 10,
      loc: 'Area Bahan 1',
      moves: [
        {
          date: '2026-12-04',
          type: 'Masuk',
          qty: 5,
          reason: 'Penerimaan contoh'
        }
      ]
    },
    {
      id: 'RM02',
      name: 'Minyak nabati demo',
      category: 'Bahan Baku',
      qty: 14,
      unit: 'kg',
      min: 8,
      loc: 'Area Bahan 1',
      moves: [
        { date: '2026-12-03', type: 'Masuk', qty: 6, reason: 'Stok demo' }
      ]
    },
    {
      id: 'RM03',
      name: 'Pewangi herbal demo',
      category: 'Bahan Baku',
      qty: 2.4,
      unit: 'kg',
      min: 3,
      loc: 'Area Bahan 2',
      moves: [
        {
          date: '2026-12-02',
          type: 'Keluar',
          qty: 1,
          reason: 'Pemakaian uji demo'
        }
      ]
    },
    {
      id: 'PK01',
      name: 'Kotak sabun 100 g',
      category: 'Kemasan',
      qty: 120,
      unit: 'pcs',
      min: 100,
      loc: 'Rak Kemasan B',
      moves: [
        {
          date: '2026-12-05',
          type: 'Masuk',
          qty: 50,
          reason: 'Penerimaan contoh'
        }
      ]
    },
    {
      id: 'PK02',
      name: 'Label SARALIE demo',
      category: 'Kemasan',
      qty: 35,
      unit: 'pcs',
      min: 60,
      loc: 'Rak Kemasan A',
      moves: [
        {
          date: '2026-12-04',
          type: 'Keluar',
          qty: 12,
          reason: 'Simulasi label batch'
        }
      ]
    },
    {
      id: 'PK03',
      name: 'Kertas pelindung',
      category: 'Kemasan',
      qty: 240,
      unit: 'lembar',
      min: 100,
      loc: 'Rak Kemasan C',
      moves: [
        { date: '2026-12-01', type: 'Masuk', qty: 100, reason: 'Stok contoh' }
      ]
    },
    {
      id: 'FG02',
      name: 'Paket sabun demo',
      category: 'Produk Jadi',
      qty: 16,
      unit: 'paket',
      min: 10,
      loc: 'Rak Produk B',
      moves: [
        {
          date: '2026-12-03',
          type: 'Masuk',
          qty: 10,
          reason: 'Produksi simulasi'
        }
      ]
    }
  ],
  feedback: [
    {
      id: 'F-01',
      product: 'Sabun SARALIE 100 g',
      date: '2026-12-06',
      category: 'Aroma',
      rating: 5,
      status: 'Baru',
      batch: 'BATCH-DEMO-06',
      text: 'Aromanya terasa lembut dan nyaman untuk pemakaian harian.',
      note: ''
    },
    {
      id: 'F-02',
      product: 'Sabun SARALIE 100 g',
      date: '2026-12-05',
      category: 'Kemasan',
      rating: 4,
      status: 'Ditinjau',
      batch: 'BATCH-DEMO-05',
      text: 'Kemasan terlihat rapi; ukuran tulisan bisa dibuat sedikit lebih jelas.',
      note: 'Masuk agenda evaluasi kemasan demo.'
    },
    {
      id: 'F-03',
      product: 'Sabun SARALIE 100 g',
      date: '2026-12-04',
      category: 'Tekstur',
      rating: 4,
      status: 'Baru',
      batch: 'BATCH-DEMO-04',
      text: 'Busa cukup dan bilasnya terasa mudah.',
      note: ''
    },
    {
      id: 'F-04',
      product: 'Sabun SARALIE 100 g',
      date: '2026-12-02',
      category: 'Pemakaian',
      rating: 3,
      status: 'Ditindaklanjuti',
      batch: 'BATCH-DEMO-02',
      text: 'Ingin ada petunjuk penyimpanan setelah digunakan.',
      note: 'Catatan petunjuk disimpan untuk diskusi.'
    },
    {
      id: 'F-05',
      product: 'Sabun SARALIE 100 g',
      date: '2026-12-01',
      category: 'Aroma',
      rating: 5,
      status: 'Baru',
      batch: 'BATCH-DEMO-01',
      text: 'Wangi herbalnya ringan dan tidak terlalu kuat.',
      note: ''
    },
    {
      id: 'F-06',
      product: 'Sabun SARALIE 100 g',
      date: '2026-11-28',
      category: 'Bentuk',
      rating: 4,
      status: 'Ditinjau',
      batch: 'BATCH-DEMO-00',
      text: 'Bentuk sabun mudah digenggam.',
      note: ''
    }
  ],
  team: [
    ['Nara Putri', 'Operasional', 'Aktif'],
    ['Bima Satria', 'Admin Order', 'Aktif'],
    ['Sari Wulan', 'Produk', 'Aktif'],
    ['Damar Aji', 'Stok', 'Aktif'],
    ['Raka Nusa', 'Manajer Demo', 'Aktif'],
    ['Ayu Kirana', 'Customer Care', 'Aktif'],
    ['Tara Lestari', 'HR Demo', 'Aktif'],
    ['Fajar Pradana', 'Operasional', 'Aktif'],
    ['Mira Sekar', 'Admin Order', 'Aktif'],
    ['Reno Aditya', 'Produk', 'Aktif']
  ].map((x, i) => ({
    id: 'TM-' + (i + 1),
    name: x[0],
    role: x[1],
    state: x[2],
    team: x[1]
  })),
  leave: [
    {
      id: 'LV-01',
      name: 'Sari Wulan',
      team: 'Produk',
      start: '2026-12-10',
      end: '2026-12-11',
      reason: 'Keperluan pribadi (contoh)',
      status: 'Menunggu',
      note: ''
    },
    {
      id: 'LV-02',
      name: 'Bima Satria',
      team: 'Admin Order',
      start: '2026-12-02',
      end: '2026-12-02',
      reason: 'Urusan keluarga (contoh)',
      status: 'Disetujui',
      note: 'Contoh persetujuan.'
    },
    {
      id: 'LV-03',
      name: 'Damar Aji',
      team: 'Stok',
      start: '2026-12-08',
      end: '2026-12-08',
      reason: 'Keperluan pribadi (contoh)',
      status: 'Menunggu',
      note: ''
    }
  ],
  activities: [
    { text: 'Order SO-26041 dibuat', time: 'Hari ini · 09.20' },
    { text: 'Feedback F-02 ditinjau', time: 'Kemarin · 15.10' },
    { text: 'Stok demo diperbarui', time: 'Kemarin · 11.45' }
  ]
}
// Only these original fictional orders have known example channels.
const demoOrderChannels = {
  'SO-26041':'Instagram','SO-26040':'TikTok','SO-26039':'WhatsApp','SO-26038':'WhatsApp',
  'SO-26037':'Facebook','SO-26036':'Instagram','SO-26035':'Instagram','SO-26034':'WhatsApp',
  'SO-26033':'Instagram','SO-26032':'TikTok','SO-26031':'Facebook','SO-26030':'Offline / langsung'
}
for (const order of seed.orders) {
  order.socialChannel = demoOrderChannels[order.id]
  order.poReference = 'DEMO-' + order.id
}
if (typeof module !== 'undefined' && module.exports) module.exports = seed
