# BikeSupport Backend REST API

Repositori resmi layanan backend REST API untuk Proyek Akhir Mata Kuliah **Pengembangan Aplikasi Mobile (PAM) 2026** — Program Studi Teknologi Informasi, Universitas Muhammadiyah Yogyakarta.

## 1. Deskripsi Singkat
Layanan backend REST API terpusat untuk aplikasi Android **BikeSupport** (`0202_BikeSupport`) yang mengelola autentikasi JWT (*Access Token* & *Refresh Token*), 7 tabel relasional pada PostgreSQL, 5 modul CRUDS penuh, sinkronisasi stok otomatis, serta unggahan berkas gambar (`multipart/form-data`).

## 2. Teknologi Backend
- **Runtime & Framework:** Node.js, Express.js
- **ORM & Database:** Sequelize ORM, PostgreSQL (Lokal)
- **Keamanan & Upload:** JSON Web Token (JWT), bcrypt (*password hashing*), Multer (`multipart/form-data`)

## 3. Daftar Rute Utama REST API
- `/api/auth` — Register Customer, Login, Refresh Token
- `/api/categories` — CRUDS Kategori + `extra_attributes` JSON
- `/api/products` — CRUDS Produk + Foto + `product_attributes` Dinamis
- `/api/orders` — Checkout Customer, Riwayat, Upload Bukti Bayar, Verifikasi & Sinkronisasi Stok Admin
- `/api/stock-movements` — CRUDS Mutasi Stok (`MASUK`/`KELUAR`) + `extra_attributes` JSON
- `/api/users` — CRUDS Akun Pengguna (Tambah Admin, Ubah Status, Hapus Tervalidasi)

## 4. Progress Mingguan (Weekly Progress)

Berikut adalah linimasa pengembangan layanan backend **BikeSupport API** berdasarkan riwayat *git commit*:

📅 **Minggu 1 (5 Desember 2026 – 11 Desember 2026)**
- **Inisialisasi Repositori Backend** (`pending_hash`): Pembuatan repositori `0202_API_BikeSupport` dan dokumentasi awal kontrak 6 rute utama REST API.