const express = require('express');
const cors = require('cors');
const path = require('path');
const multer = require('multer');
require('dotenv').config();

const { sequelize } = require('./models');
const authRoutes = require('./routes/authRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const productRoutes = require('./routes/productRoutes');
const orderRoutes = require('./routes/orderRoutes');
const stockMovementRoutes = require('./routes/stockMovementRoutes');
const userRoutes = require('./routes/userRoutes');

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

// Pendaftaran seluruh 6 rute utama API sesuai SRS
app.use('/api/auth', authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/stock-movements', stockMovementRoutes);
app.use('/api/users', userRoutes);

// Middleware penanganan rute tidak ditemukan (404)
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan`,
  });
});

// Middleware penanganan error global (termasuk error ukuran/format Multer)
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Ukuran berkas gambar terlalu besar. Maksimal 5 MB.'
        : `Gagal mengunggah berkas: ${err.message}`;
    return res.status(400).json({
      success: false,
      message,
    });
  }

  console.error('[SERVER ERROR]', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Terjadi kesalahan internal pada server',
  });
});

// Uji koneksi PostgreSQL, sinkronisasi tabel, lalu jalankan server Express
async function startServer() {
  try {
    await sequelize.authenticate();
    console.log(`[DB] Koneksi ke PostgreSQL (${process.env.DB_NAME}) berhasil.`);

    await sequelize.sync();
    console.log('[DB] 7 tabel relasional BikeSupport tersinkronisasi.');

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`[SERVER] BikeSupport API aktif di http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('[DB ERROR] Gagal terhubung ke PostgreSQL:', error.message);
    process.exit(1);
  }
}

startServer();