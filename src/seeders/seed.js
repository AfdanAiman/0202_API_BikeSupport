const bcrypt = require('bcryptjs');
const {
  sequelize,
  User,
  Category,
  Product,
  ProductAttribute,
  StockMovement,
} = require('../models');

async function runSeed() {
  try {
    await sequelize.authenticate();
    await sequelize.sync();
    console.log('[SEED] Sinkronisasi 7 tabel PostgreSQL berhasil.');

    // 1. Seed akun bawaan Admin & Customer (password di-hash dengan bcrypt)
    const adminPasswordHash = await bcrypt.hash('admin123', 10);
    const customerPasswordHash = await bcrypt.hash('customer123', 10);

    await User.findOrCreate({
      where: { email: 'admin@bikesupport.id' },
      defaults: {
        name: 'Admin BikeSupport',
        email: 'admin@bikesupport.id',
        password: adminPasswordHash,
        role: 'Admin',
        status: 'Aktif',
      },
    });

    await User.findOrCreate({
      where: { email: 'customer@bikesupport.id' },
      defaults: {
        name: 'Budi Pelanggan',
        email: 'customer@bikesupport.id',
        password: customerPasswordHash,
        role: 'Customer',
        status: 'Aktif',
      },
    });
    console.log('[SEED] Akun bawaan Admin & Customer siap.');

    // 2. Seed data contoh kategori, produk, spesifikasi dinamis, dan stok awal (hanya jika kategori masih kosong)
    const existingCategories = await Category.count();
    if (existingCategories === 0) {
      const [catEbike, catRem, catBan] = await Category.bulkCreate(
        [
          {
            name: 'Kelistrikan E-Bike',
            description: 'Baterai, controller, dan charger untuk sepeda listrik',
            extra_attributes: {
              segmen: 'Sepeda Listrik',
              garansi_toko: '30 Hari',
            },
          },
          {
            name: 'Sistem Pengereman',
            description: 'Kampas rem cakram, rotor, dan kabel rem sepeda',
            extra_attributes: {
              segmen: 'Sepeda Konvensional & E-Bike',
              rak_gudang: 'Rak B-02',
            },
          },
          {
            name: 'Ban & Roda',
            description: 'Ban luar, ban dalam, dan pentil sepeda berbagai ukuran',
            extra_attributes: {
              segmen: 'Umum',
              rak_gudang: 'Rak C-01',
            },
          },
        ],
        { returning: true }
      );

      const [prod1, prod2, prod3] = await Product.bulkCreate(
        [
          {
            category_id: catEbike.id,
            name: 'Controller Brushless E-Bike 48V 350W',
            description: 'Controller universal untuk sepeda listrik 48V dengan proteksi panas.',
            price: 185000,
            stock: 12,
            min_stock: 5,
            image_url: null,
          },
          {
            category_id: catRem.id,
            name: 'Kampas Rem Cakram Semi-Metalik',
            description: 'Kampas rem tahan panas dan tidak berisik untuk rem cakram mekanik/hidrolik.',
            price: 35000,
            stock: 4,
            min_stock: 5,
            image_url: null,
          },
          {
            category_id: catBan.id,
            name: 'Ban Luar Tubeless E-Bike 14x2.50',
            description: 'Ban luar tubeless tebal dengan alur anti slip untuk harian.',
            price: 145000,
            stock: 10,
            min_stock: 4,
            image_url: null,
          },
        ],
        { returning: true }
      );

      await ProductAttribute.bulkCreate([
        { product_id: prod1.id, attribute_key: 'Tegangan', attribute_value: '48V' },
        { product_id: prod1.id, attribute_key: 'Daya Maksimal', attribute_value: '350W' },
        { product_id: prod2.id, attribute_key: 'Material', attribute_value: 'Semi-Metalik' },
        { product_id: prod2.id, attribute_key: 'Kompatibilitas', attribute_value: 'Cakram Mekanik & Hidrolik' },
        { product_id: prod3.id, attribute_key: 'Ukuran', attribute_value: '14 x 2.50 Inch' },
        { product_id: prod3.id, attribute_key: 'Tipe', attribute_value: 'Tubeless' },
      ]);

      await StockMovement.bulkCreate([
        {
          product_id: prod1.id,
          type: 'MASUK',
          quantity: 12,
          notes: 'Stok awal pembukaan gudang',
          extra_attributes: { supplier: 'PT E-Bike Nusantara' },
        },
        {
          product_id: prod2.id,
          type: 'MASUK',
          quantity: 4,
          notes: 'Stok awal etalase (kondisi menipis untuk uji peringatan)',
          extra_attributes: { supplier: 'CV Suku Cadang Jaya' },
        },
        {
          product_id: prod3.id,
          type: 'MASUK',
          quantity: 10,
          notes: 'Stok awal gudang utama',
          extra_attributes: { supplier: 'Distributor Ban Sentosa' },
        },
      ]);

      console.log('[SEED] Data contoh kategori, produk, spesifikasi dinamis, dan stok awal berhasil dibuat.');
    } else {
      console.log('[SEED] Data kategori sudah ada, melewati seed produk contoh.');
    }

    await sequelize.close();
    console.log('[SEED] Selesai.');
  } catch (error) {
    console.error('[SEED ERROR]', error);
    process.exit(1);
  }
}

runSeed();