const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const sequelize = require('./config/database');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware global untuk CORS, JSON, dan form-urlencoded
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Menyajikan folder uploads secara statis agar Coil Android bisa memuat foto produk & bukti bayar
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

// Endpoint root untuk pengecekan status server
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'BikeSupport REST API v0.1 berjalan dengan baik',
    timestamp: new Date().toISOString(),
  });
});

// Middleware penanganan rute tidak ditemukan (404)
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan`,
  });
});

// Middleware penanganan error global
app.use((err, req, res, next) => {
  console.error('[SERVER ERROR]', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Terjadi kesalahan internal pada server',
  });
});

// Uji koneksi PostgreSQL lalu jalankan server Express
async function startServer() {
  try {
    await sequelize.authenticate();
    console.log(`[DB] Koneksi ke PostgreSQL (${process.env.DB_NAME}) berhasil.`);

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`[SERVER] BikeSupport API aktif di http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('[DB ERROR] Gagal terhubung ke PostgreSQL:', error.message);
    process.exit(1);
  }
}

startServer();