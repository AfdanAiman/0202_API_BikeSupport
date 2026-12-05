const { Op } = require('sequelize');
const { sequelize, StockMovement, Product } = require('../models');

const VALID_TYPES = ['MASUK', 'KELUAR'];

function parseExtraAttributes(raw) {
  if (raw === undefined) {
    return { provided: false, valid: true, value: null };
  }

  if (raw === null || raw === '') {
    return { provided: true, valid: true, value: null };
  }

  let parsed = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      return {
        provided: true,
        valid: false,
        message: 'Format JSON extra_attributes tidak valid.',
      };
    }
  }

  if (typeof parsed !== 'object' || Array.isArray(parsed) || parsed === null) {
    return {
      provided: true,
      valid: false,
      message: 'extra_attributes harus berupa objek pasangan key-value JSON.',
    };
  }

  const cleaned = {};
  for (const [k, v] of Object.entries(parsed)) {
    const key = String(k).trim();
    if (key) {
      cleaned[key] = v === null || v === undefined ? '' : String(v).trim();
    }
  }

  return {
    provided: true,
    valid: true,
    value: Object.keys(cleaned).length > 0 ? cleaned : null,
  };
}

const movementInclude = [
  {
    model: Product,
    as: 'product',
    attributes: ['id', 'name', 'stock', 'min_stock', 'image_url'],
  },
];

// GET /api/stock-movements — REQ-STK-01, REQ-STK-02
async function getAllStockMovements(req, res, next) {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const type = typeof req.query.type === 'string' ? req.query.type.trim().toUpperCase() : '';
    const productId = req.query.product_id ? Number(req.query.product_id) : null;

    const where = {};

    if (type && VALID_TYPES.includes(type)) {
      where.type = type;
    }

    if (productId && Number.isInteger(productId) && productId > 0) {
      where.product_id = productId;
    }

    if (search) {
      where[Op.or] = [
        { notes: { [Op.iLike]: `%${search}%` } },
        { '$product.name$': { [Op.iLike]: `%${search}%` } },
      ];
    }

    const movements = await StockMovement.findAll({
      where,
      include: movementInclude,
      order: [
        ['created_at', 'DESC'],
        ['id', 'DESC'],
      ],
    });

    return res.status(200).json({
      success: true,
      message: 'Daftar riwayat mutasi stok berhasil dimuat.',
      data: movements,
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/stock-movements/:id
async function getStockMovementById(req, res, next) {
  try {
    const movement = await StockMovement.findByPk(req.params.id, {
      include: movementInclude,
    });

    if (!movement) {
      return res.status(404).json({
        success: false,
        message: 'Data mutasi stok tidak ditemukan.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Detail mutasi stok berhasil dimuat.',
      data: movement,
    });
  } catch (error) {
    next(error);
  }
}

// POST /api/stock-movements — REQ-STK-03 (Tambah Mutasi MASUK/KELUAR & Sinkronisasi Stok)
async function createStockMovement(req, res, next) {
  const transaction = await sequelize.transaction();
  try {
    const productId = Number(req.body.product_id);
    const type = typeof req.body.type === 'string' ? req.body.type.trim().toUpperCase() : '';
    const quantity = Number(req.body.quantity);
    const notes = typeof req.body.notes === 'string' ? req.body.notes.trim() : null;

    if (!Number.isInteger(productId) || productId <= 0) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Produk (product_id) wajib dipilih.',
      });
    }

    if (!VALID_TYPES.includes(type)) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Tipe mutasi (type) wajib bernilai MASUK atau KELUAR.',
      });
    }

    if (!Number.isInteger(quantity) || quantity <= 0) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Jumlah (quantity) wajib berupa bilangan bulat minimal 1.',
      });
    }

    const extraResult = parseExtraAttributes(req.body.extra_attributes);
    if (!extraResult.valid) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: extraResult.message,
      });
    }

    const product = await Product.findByPk(productId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (!product) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Produk tidak ditemukan.',
      });
    }

    let newStock = product.stock;
    if (type === 'MASUK') {
      newStock = product.stock + quantity;
    } else {
      if (product.stock < quantity) {
        await transaction.rollback();
        return res.status(400).json({
          success: false,
          message: `Stok produk "${product.name}" tidak mencukupi (tersedia: ${product.stock}, keluar: ${quantity}).`,
        });
      }
      newStock = product.stock - quantity;
    }

    await product.update({ stock: newStock }, { transaction });

    const newMovement = await StockMovement.create(
      {
        product_id: product.id,
        type,
        quantity,
        notes: notes || null,
        extra_attributes: extraResult.value,
      },
      { transaction }
    );

    await transaction.commit();

    const createdWithProduct = await StockMovement.findByPk(newMovement.id, {
      include: movementInclude,
    });

    return res.status(201).json({
      success: true,
      message: `Mutasi stok ${type} berhasil dicatat dan stok produk diperbarui.`,
      data: createdWithProduct,
    });
  } catch (error) {
    await transaction.rollback();
    next(error);
  }
}

// PUT /api/stock-movements/:id — Ubah catatan, extra_attributes, atau koreksi mutasi manual
async function updateStockMovement(req, res, next) {
  const transaction = await sequelize.transaction();
  try {
    const movement = await StockMovement.findByPk(req.params.id, { transaction });
    if (!movement) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Data mutasi stok tidak ditemukan.',
      });
    }

    const isOrderLinked = Boolean(movement.extra_attributes && movement.extra_attributes.order_id);

    const newType =
      req.body.type !== undefined
        ? String(req.body.type).trim().toUpperCase()
        : movement.type;
    const newQuantity =
      req.body.quantity !== undefined ? Number(req.body.quantity) : movement.quantity;

    if (!VALID_TYPES.includes(newType)) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Tipe mutasi (type) wajib bernilai MASUK atau KELUAR.',
      });
    }

    if (!Number.isInteger(newQuantity) || newQuantity <= 0) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Jumlah (quantity) wajib berupa bilangan bulat minimal 1.',
      });
    }

    const typeOrQtyChanged = newType !== movement.type || newQuantity !== movement.quantity;

    if (isOrderLinked && typeOrQtyChanged) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Tipe dan jumlah mutasi yang terhubung dengan pesanan tidak dapat diubah secara manual.',
      });
    }

    const extraResult = parseExtraAttributes(req.body.extra_attributes);
    if (!extraResult.valid) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: extraResult.message,
      });
    }

    if (typeOrQtyChanged) {
      const product = await Product.findByPk(movement.product_id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (!product) {
        await transaction.rollback();
        return res.status(404).json({
          success: false,
          message: 'Produk terkait mutasi tidak ditemukan.',
        });
      }

      // Batalkan dampak mutasi lama, lalu terapkan dampak mutasi baru
      const oldEffect = movement.type === 'MASUK' ? movement.quantity : -movement.quantity;
      const newEffect = newType === 'MASUK' ? newQuantity : -newQuantity;
      const adjustedStock = product.stock - oldEffect + newEffect;

      if (adjustedStock < 0) {
        await transaction.rollback();
        return res.status(400).json({
          success: false,
          message: `Perubahan mutasi ditolak karena akan membuat stok "${product.name}" menjadi negatif (${adjustedStock}).`,
        });
      }

      await product.update({ stock: adjustedStock }, { transaction });
    }

    const updatePayload = {
      type: newType,
      quantity: newQuantity,
    };

    if (req.body.notes !== undefined) {
      updatePayload.notes =
        req.body.notes === null ? null : String(req.body.notes).trim() || null;
    }

    if (extraResult.provided) {
      updatePayload.extra_attributes = extraResult.value;
    }

    await movement.update(updatePayload, { transaction });
    await transaction.commit();

    const updatedWithProduct = await StockMovement.findByPk(movement.id, {
      include: movementInclude,
    });

    return res.status(200).json({
      success: true,
      message: 'Data mutasi stok berhasil diperbarui.',
      data: updatedWithProduct,
    });
  } catch (error) {
    await transaction.rollback();
    next(error);
  }
}

// DELETE /api/stock-movements/:id — REQ-STK-05 (Hapus mutasi manual & kembalikan stok produk)
async function deleteStockMovement(req, res, next) {
  const transaction = await sequelize.transaction();
  try {
    const movement = await StockMovement.findByPk(req.params.id, { transaction });
    if (!movement) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Data mutasi stok tidak ditemukan.',
      });
    }

    if (movement.extra_attributes && movement.extra_attributes.order_id) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Riwayat mutasi yang berasal dari sinkronisasi pesanan tidak dapat dihapus secara manual.',
      });
    }

    const product = await Product.findByPk(movement.product_id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (product) {
      const revertedStock =
        movement.type === 'MASUK'
          ? product.stock - movement.quantity
          : product.stock + movement.quantity;

      if (revertedStock < 0) {
        await transaction.rollback();
        return res.status(400).json({
          success: false,
          message: `Mutasi MASUK tidak dapat dihapus karena stok "${product.name}" saat ini (${product.stock}) lebih kecil dari jumlah mutasi (${movement.quantity}).`,
        });
      }

      await product.update({ stock: revertedStock }, { transaction });
    }

    await movement.destroy({ transaction });
    await transaction.commit();

    return res.status(200).json({
      success: true,
      message: 'Riwayat mutasi stok berhasil dihapus dan stok produk disesuaikan kembali.',
      data: { id: movement.id },
    });
  } catch (error) {
    await transaction.rollback();
    next(error);
  }
}

module.exports = {
  getAllStockMovements,
  getStockMovementById,
  createStockMovement,
  updateStockMovement,
  deleteStockMovement,
};