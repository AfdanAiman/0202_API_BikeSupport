const fs = require('fs');
const path = require('path');
const { Op } = require('sequelize');
const {
  sequelize,
  Order,
  OrderItem,
  Product,
  User,
  StockMovement,
} = require('../models');

const VALID_STATUSES = [
  'Menunggu Konfirmasi',
  'Diproses',
  'Selesai',
  'Dibatalkan',
];

const STOCK_DEDUCTED_STATUSES = ['Diproses', 'Selesai'];

const ALLOWED_TRANSITIONS = {
  'Menunggu Konfirmasi': ['Diproses', 'Dibatalkan'],
  Diproses: ['Selesai', 'Dibatalkan'],
  Selesai: [],
  Dibatalkan: [],
};

function removeLocalImage(imageUrl) {
  if (!imageUrl || typeof imageUrl !== 'string' || !imageUrl.startsWith('/uploads/')) {
    return;
  }
  const filePath = path.join(__dirname, '..', '..', imageUrl);
  if (fs.existsSync(filePath)) {
    fs.unlink(filePath, (err) => {
      if (err) console.error('[FILE CLEANUP ERROR]', err.message);
    });
  }
}

function cleanupUploadedFile(file) {
  if (file && file.path && fs.existsSync(file.path)) {
    fs.unlink(file.path, () => {});
  }
}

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

const orderIncludeRelations = [
  {
    model: User,
    as: 'user',
    attributes: ['id', 'name', 'email'],
  },
  {
    model: OrderItem,
    as: 'items',
    attributes: ['id', 'product_id', 'quantity', 'price'],
    include: [
      {
        model: Product,
        as: 'product',
        attributes: ['id', 'name', 'image_url', 'price', 'stock'],
      },
    ],
  },
];

async function getAllOrders(req, res, next) {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';

    const where = {};

    if (status && VALID_STATUSES.includes(status)) {
      where.status = status;
    }

    if (search) {
      const orConditions = [
        { shipping_address: { [Op.iLike]: `%${search}%` } },
        { '$user.name$': { [Op.iLike]: `%${search}%` } },
        { '$user.email$': { [Op.iLike]: `%${search}%` } },
      ];

      const numericId = Number(search);
      if (Number.isInteger(numericId) && numericId > 0) {
        orConditions.push({ id: numericId });
      }

      where[Op.or] = orConditions;
    }

    const orders = await Order.findAll({
      where,
      include: orderIncludeRelations,
      order: [
        ['created_at', 'DESC'],
        ['id', 'DESC'],
      ],
    });

    return res.status(200).json({
      success: true,
      message: 'Daftar pesanan berhasil dimuat.',
      data: orders,
    });
  } catch (error) {
    next(error);
  }
}

async function getMyOrders(req, res, next) {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const where = { user_id: req.user.id };

    if (status && VALID_STATUSES.includes(status)) {
      where.status = status;
    }

    const orders = await Order.findAll({
      where,
      include: orderIncludeRelations,
      order: [
        ['created_at', 'DESC'],
        ['id', 'DESC'],
      ],
    });

    return res.status(200).json({
      success: true,
      message: 'Riwayat pesanan berhasil dimuat.',
      data: orders,
    });
  } catch (error) {
    next(error);
  }
}

async function getOrderById(req, res, next) {
  try {
    const order = await Order.findByPk(req.params.id, {
      include: orderIncludeRelations,
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Pesanan tidak ditemukan.',
      });
    }

    if (req.user.role === 'Customer' && order.user_id !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Anda tidak memiliki izin untuk melihat pesanan milik pengguna lain.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Detail pesanan berhasil dimuat.',
      data: order,
    });
  } catch (error) {
    next(error);
  }
}

async function createOrder(req, res, next) {
  const transaction = await sequelize.transaction();
  try {
    const shippingAddress =
      typeof req.body.shipping_address === 'string'
        ? req.body.shipping_address.trim()
        : '';
    const rawItems = req.body.items;

    if (!shippingAddress) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Alamat pengiriman wajib diisi.',
      });
    }

    if (!Array.isArray(rawItems) || rawItems.length === 0) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Daftar item pesanan (items) tidak boleh kosong.',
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

    const mergedMap = new Map();
    for (const item of rawItems) {
      const productId = Number(item?.product_id);
      const quantity = Number(item?.quantity);

      if (!Number.isInteger(productId) || productId <= 0) {
        await transaction.rollback();
        return res.status(400).json({
          success: false,
          message: 'Setiap item wajib memiliki product_id yang valid.',
        });
      }

      if (!Number.isInteger(quantity) || quantity <= 0) {
        await transaction.rollback();
        return res.status(400).json({
          success: false,
          message: 'Jumlah (quantity) setiap item wajib berupa bilangan bulat minimal 1.',
        });
      }

      mergedMap.set(productId, (mergedMap.get(productId) || 0) + quantity);
    }

    let totalAmount = 0;
    const preparedItems = [];

    for (const [productId, quantity] of mergedMap.entries()) {
      const product = await Product.findByPk(productId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (!product) {
        await transaction.rollback();
        return res.status(404).json({
          success: false,
          message: `Produk dengan ID ${productId} tidak ditemukan.`,
        });
      }

      if (product.stock < quantity) {
        await transaction.rollback();
        return res.status(400).json({
          success: false,
          message: `Stok produk "${product.name}" tidak mencukupi (tersedia: ${product.stock}, diminta: ${quantity}).`,
        });
      }

      const unitPrice = Number(product.price);
      totalAmount += unitPrice * quantity;
      preparedItems.push({
        product_id: product.id,
        quantity,
        price: unitPrice,
      });
    }

    const newOrder = await Order.create(
      {
        user_id: req.user.id,
        total_amount: totalAmount,
        shipping_address: shippingAddress,
        payment_proof_url: null,
        status: 'Menunggu Konfirmasi',
        extra_attributes: extraResult.value,
      },
      { transaction }
    );

    await OrderItem.bulkCreate(
      preparedItems.map((item) => ({
        order_id: newOrder.id,
        product_id: item.product_id,
        quantity: item.quantity,
        price: item.price,
      })),
      { transaction }
    );

    await transaction.commit();

    const createdOrder = await Order.findByPk(newOrder.id, {
      include: orderIncludeRelations,
    });

    return res.status(201).json({
      success: true,
      message: 'Pesanan berhasil dibuat. Silakan unggah foto bukti transfer bank.',
      data: createdOrder,
    });
  } catch (error) {
    await transaction.rollback();
    next(error);
  }
}

async function uploadPaymentProof(req, res, next) {
  const transaction = await sequelize.transaction();
  try {
    const order = await Order.findByPk(req.params.id, { transaction });

    if (!order) {
      await transaction.rollback();
      cleanupUploadedFile(req.file);
      return res.status(404).json({
        success: false,
        message: 'Pesanan tidak ditemukan.',
      });
    }

    if (order.user_id !== req.user.id) {
      await transaction.rollback();
      cleanupUploadedFile(req.file);
      return res.status(403).json({
        success: false,
        message: 'Anda tidak memiliki izin untuk mengubah pesanan milik pengguna lain.',
      });
    }

    if (order.status !== 'Menunggu Konfirmasi') {
      await transaction.rollback();
      cleanupUploadedFile(req.file);
      return res.status(400).json({
        success: false,
        message: 'Bukti transfer hanya dapat diunggah saat pesanan berstatus Menunggu Konfirmasi.',
      });
    }

    if (!req.file) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Berkas foto bukti transfer (payment_proof) wajib diunggah.',
      });
    }

    const oldProofUrl = order.payment_proof_url;

    await order.update(
      { payment_proof_url: `/uploads/${req.file.filename}` },
      { transaction }
    );

    await transaction.commit();

    if (oldProofUrl) {
      removeLocalImage(oldProofUrl);
    }

    const updatedOrder = await Order.findByPk(order.id, {
      include: orderIncludeRelations,
    });

    return res.status(200).json({
      success: true,
      message: 'Bukti transfer berhasil diunggah.',
      data: updatedOrder,
    });
  } catch (error) {
    await transaction.rollback();
    cleanupUploadedFile(req.file);
    next(error);
  }
}

async function updateOrderStatus(req, res, next) {
  const transaction = await sequelize.transaction();
  try {
    const order = await Order.findByPk(req.params.id, {
      include: [
        {
          model: OrderItem,
          as: 'items',
        },
      ],
      transaction,
    });

    if (!order) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Pesanan tidak ditemukan.',
      });
    }

    const updatePayload = {};
    const oldStatus = order.status;
    let newStatus = oldStatus;

    if (req.body.status !== undefined && req.body.status !== '') {
      const requestedStatus = String(req.body.status).trim();
      if (!VALID_STATUSES.includes(requestedStatus)) {
        await transaction.rollback();
        return res.status(400).json({
          success: false,
          message: `Status tidak valid. Pilihan yang diperbolehkan: ${VALID_STATUSES.join(', ')}.`,
        });
      }

      if (requestedStatus !== oldStatus) {
        const allowedNext = ALLOWED_TRANSITIONS[oldStatus] || [];
        if (!allowedNext.includes(requestedStatus)) {
          await transaction.rollback();
          return res.status(400).json({
            success: false,
            message: `Transisi status dari "${oldStatus}" ke "${requestedStatus}" tidak diperbolehkan.`,
          });
        }
      }

      newStatus = requestedStatus;
      updatePayload.status = newStatus;
    }

    if (req.body.shipping_address !== undefined) {
      const addr = String(req.body.shipping_address).trim();
      if (!addr) {
        await transaction.rollback();
        return res.status(400).json({
          success: false,
          message: 'Alamat pengiriman tidak boleh kosong.',
        });
      }
      updatePayload.shipping_address = addr;
    }

    const extraResult = parseExtraAttributes(req.body.extra_attributes);
    if (!extraResult.valid) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: extraResult.message,
      });
    }
    if (extraResult.provided) {
      updatePayload.extra_attributes = extraResult.value;
    }

    const wasDeducted = STOCK_DEDUCTED_STATUSES.includes(oldStatus);
    const willBeDeducted = STOCK_DEDUCTED_STATUSES.includes(newStatus);

    if (!wasDeducted && willBeDeducted) {
      for (const item of order.items) {
        const product = await Product.findByPk(item.product_id, {
          transaction,
          lock: transaction.LOCK.UPDATE,
        });

        if (!product) {
          await transaction.rollback();
          return res.status(404).json({
            success: false,
            message: `Produk dengan ID ${item.product_id} pada pesanan tidak ditemukan.`,
          });
        }

        if (product.stock < item.quantity) {
          await transaction.rollback();
          return res.status(400).json({
            success: false,
            message: `Stok produk "${product.name}" tidak mencukupi untuk memproses pesanan (tersedia: ${product.stock}, dibutuhkan: ${item.quantity}).`,
          });
        }

        await product.update(
          { stock: product.stock - item.quantity },
          { transaction }
        );

        await StockMovement.create(
          {
            product_id: product.id,
            type: 'KELUAR',
            quantity: item.quantity,
            notes: `Pengurangan stok otomatis dari Pesanan #${order.id} (${newStatus})`,
            extra_attributes: {
              order_id: order.id,
              sumber: 'sinkronisasi_pesanan',
            },
          },
          { transaction }
        );
      }
    } else if (wasDeducted && !willBeDeducted) {
      for (const item of order.items) {
        const product = await Product.findByPk(item.product_id, {
          transaction,
          lock: transaction.LOCK.UPDATE,
        });

        if (product) {
          await product.update(
            { stock: product.stock + item.quantity },
            { transaction }
          );

          await StockMovement.create(
            {
              product_id: product.id,
              type: 'MASUK',
              quantity: item.quantity,
              notes: `Pengembalian stok otomatis dari pembatalan Pesanan #${order.id}`,
              extra_attributes: {
                order_id: order.id,
                sumber: 'pembatalan_pesanan',
              },
            },
            { transaction }
          );
        }
      }
    }

    if (Object.keys(updatePayload).length > 0) {
      await order.update(updatePayload, { transaction });
    }

    await transaction.commit();

    const updatedOrder = await Order.findByPk(order.id, {
      include: orderIncludeRelations,
    });

    return res.status(200).json({
      success: true,
      message: 'Pesanan berhasil diperbarui.',
      data: updatedOrder,
    });
  } catch (error) {
    await transaction.rollback();
    next(error);
  }
}

async function cancelOrder(req, res, next) {
  try {
    const order = await Order.findByPk(req.params.id);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Pesanan tidak ditemukan.',
      });
    }

    if (order.user_id !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Anda tidak memiliki izin untuk membatalkan pesanan milik pengguna lain.',
      });
    }

    if (order.status !== 'Menunggu Konfirmasi') {
      return res.status(400).json({
        success: false,
        message: 'Pesanan hanya dapat dibatalkan selama berstatus Menunggu Konfirmasi.',
      });
    }

    await order.update({ status: 'Dibatalkan' });

    const cancelledOrder = await Order.findByPk(order.id, {
      include: orderIncludeRelations,
    });

    return res.status(200).json({
      success: true,
      message: 'Pesanan berhasil dibatalkan.',
      data: cancelledOrder,
    });
  } catch (error) {
    next(error);
  }
}

async function deleteOrder(req, res, next) {
  try {
    const order = await Order.findByPk(req.params.id);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Pesanan tidak ditemukan.',
      });
    }

    if (order.status !== 'Dibatalkan') {
      return res.status(400).json({
        success: false,
        message: 'Hanya pesanan berstatus Dibatalkan yang dapat dihapus.',
      });
    }

    const oldProofUrl = order.payment_proof_url;
    await order.destroy();

    if (oldProofUrl) {
      removeLocalImage(oldProofUrl);
    }

    return res.status(200).json({
      success: true,
      message: 'Pesanan berstatus Dibatalkan berhasil dihapus.',
      data: { id: order.id },
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getAllOrders,
  getMyOrders,
  getOrderById,
  createOrder,
  uploadPaymentProof,
  updateOrderStatus,
  cancelOrder,
  deleteOrder,
};