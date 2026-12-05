# BikeSupport REST API — Layanan Backend E-Commerce & Manajemen Inventori Suku Cadang Sepeda

Repositori resmi layanan backend REST API untuk Proyek Akhir Mata Kuliah **Pengembangan Aplikasi Mobile (PAM) 2026** — Program Studi Teknologi Informasi, Universitas Muhammadiyah Yogyakarta.

## 1. Deskripsi Singkat
Layanan backend terpusat untuk aplikasi Android **BikeSupport** yang mengelola autentikasi JWT berbasis peran (*Admin* & *Customer*), katalog suku cadang beserta spesifikasi dinamis, keranjang/checkout pesanan, verifikasi bukti transfer bank, sinkronisasi stok gudang atomik, dan manajemen pengguna pada basis data PostgreSQL.

- **API Repository:** `0202_API_BikeSupport`
- **Mobile Repository:** `0202_BikeSupport`

## 2. Arsitektur & Teknologi
- **Runtime & Framework:** Node.js, Express.js (MVC: Routes, Controllers, Models, Middleware)
- **Database & ORM:** PostgreSQL lokal, Sequelize ORM (7 tabel relasional dengan *Foreign Key* & transaksi atomik)
- **Keamanan & Media:** JWT (*Access Token* & *Refresh Token*), `bcryptjs` (*password hashing*), *Role-Based Access Control*, serta `multer` untuk unggah gambar JPG/JPEG/PNG

## 3. Daftar 6 Rute Utama REST API

| Rute Utama | Hak Akses | Fungsi Utama |
| :--- | :--- | :--- |
| `/api/auth` | Publik | Registrasi *Customer*, login (tolak akun `Nonaktif`), & *refresh token* JWT |
| `/api/categories` | Admin & Customer (`GET`), Admin (CUD) | CRUDS kategori suku cadang, `extra_attributes` JSON, & proteksi relasi produk |
| `/api/products` | Admin & Customer (`GET`), Admin (CUD) | CRUDS katalog produk, spesifikasi dinamis (`product_attributes`), foto *multipart*, & *partial update* `min_stock` |
| `/api/orders` | Customer & Admin | Checkout *Customer*, isolasi riwayat, unggah bukti transfer, verifikasi status Admin, & sinkronisasi stok otomatis |
| `/api/stock-movements` | Khusus Admin | CRUDS mutasi stok `MASUK`/`KELUAR`, `extra_attributes` JSON, & penyesuaian stok atomik |
| `/api/users` | Admin & Profil Mandiri (`/me`) | CRUDS pengguna, filter peran/status, penonaktifan akun *real-time*, & proteksi riwayat transaksi |

## 4. Konfigurasi Lokal & Akun Bawaan
1. Salin `.env.example` menjadi `.env`, lalu sesuaikan kredensial PostgreSQL lokal (`DB_NAME`, `DB_USER`, `DB_PASSWORD`) dan kunci rahasia JWT.
2. Pasang dependensi: `npm install`
3. Sinkronisasi 7 tabel & isi data awal: `npm run seed`
4. Jalankan server pengembangan: `npm run dev` (aktif pada `http://localhost:3000`)

- **Base URL Emulator Android:** `http://10.0.2.2:3000/api/`
- **Akun Admin Bawaan:** `admin@bikesupport.id` / `admin123`
- **Akun Customer Bawaan:** `customer@bikesupport.id` / `customer123`

## 5. Progress Mingguan (Weekly Progress)

Berikut adalah linimasa pengembangan backend **BikeSupport** yang direkonstruksi secara riil berdasarkan riwayat *git commit*:

📅 **Minggu 1 (5 Desember 2026 – 11 Desember 2026)**
- **Inisialisasi Repositori & Setup Server PostgreSQL (Tahap 4A)** (`7296078`, `168f6c0`, `01b4e7d`, `a1f4c01`, `a29c63a`, `22c9006`, `799e590`, `9d3919a`): Inisialisasi repositori `0202_API_BikeSupport`, konfigurasi Sequelize ke PostgreSQL lokal, setup Express.js, `.gitignore`, `.env.example`, serta skrip `start`, `dev`, dan `seed` pada `package.json`.
- **Skema 7 Tabel Relasional & Relasi Foreign Key (Tahap 4B)** (`6f32af4`, `afbfd3e`, `9b76c07`, `4156242`, `2c679bd`, `c2d1e00`, `1435046`): Pembuatan 7 model Sequelize (`users`, `categories`, `products`, `product_attributes`, `orders`, `order_items`, `stock_movements`) beserta seluruh relasi *Foreign Key* dan *seeder* data awal.
- **Middleware Keamanan & Modul Autentikasi (Tahap 4C)** (`6e0a1fa`, `2a30d92`, `48b1352`, `23e2783`, `1435046`): Implementasi verifikasi JWT, *Role-Based Access Control*, *middleware* unggah gambar Multer (JPG/JPEG/PNG), penanganan error global Multer, serta *endpoint* `/api/auth` (*register*, *login*, *refresh*).
- **Modul CRUDS Kategori & Produk (Tahap 4D)** (`60d5a48`, `4538501`, `1435046`): Implementasi `/api/categories` dan `/api/products` mencakup `extra_attributes` JSON, spesifikasi dinamis (`product_attributes`), unggah foto produk, proteksi relasi, dan *partial update* `min_stock`.
- **Modul Pesanan & Sinkronisasi Stok (Tahap 4E)** (`037f972`, `46d6416`, `733232a`): Implementasi `/api/orders` untuk *checkout* Customer, isolasi riwayat transaksi, unggah bukti transfer, verifikasi status Admin, dan sinkronisasi stok otomatis.
- **Modul Mutasi Stok & Manajemen Pengguna (Tahap 4F)** (`3a89ad3`, `29e0a21`, `8cde24a`, `7218ff3`, `9a94cf6`): Implementasi `/api/stock-movements` dan `/api/users` (termasuk `/api/users/me`), validasi keamanan akun/mutasi, serta pengujian menyeluruh seluruh 6 rute utama via Postman.