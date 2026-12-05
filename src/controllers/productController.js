const fs = require('fs');
const path = require('path');
const { Op } = require('sequelize');
const {
  sequelize,
  Product,
  Category,
  ProductAttribute,
  OrderItem,
} = require('../models');

// Helper menghapus berkas gambar fisik di folder uploads/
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

// Helper menghapus berkas baru jika validasi request gagal
function cleanupUploadedFile(file) {
  if (file && file.path && fs.existsSync(file.path)) {
    fs.unlink(file.path, () => {});
  }
}

// Helper parsing spesifikasi dinamis (mendukung JSON string dari multipart maupun Array dari JSON body)
function parseProductAttributes(raw) {
  if (raw === undefined) {
    return { provided: false, valid: true, value: [] };
  }

  if (raw === null || raw === '') {
    return { provided: true, valid: true, value: [] };
  }

  let parsed = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      return {
        provided: true,
        valid: false,
        message: 'Format JSON spesifikasi produk (attributes) tidak valid.',
      };
    }
  }

  if (!Array.isArray(parsed)) {
    return {
      provided: true,
      valid: false,
      message: 'Spesifikasi produk (attributes) harus berupa array pasangan attribute_key dan attribute_value.',
    };
  }

  const cleaned = [];
  for (const item of parsed) {
    const key = typeof item?.attribute_key === 'string' ? item.attribute_key.trim() : '';
    const val = typeof item?.attribute_value === 'string' ? item.attribute_value.trim() : '';
    if (!key || !val) {
      return {
        provided: true,
        valid: false,
        message: 'Setiap baris spesifikasi wajib memiliki attribute_key dan attribute_value yang tidak kosong.',
      };
    }
    cleaned.push({ attribute_key: key, attribute_value: val });
  }

  return { provided: true, valid: true, value: cleaned };
}

// GET /api/products — REQ-PROD-01, REQ-PROD-02, REQ-CUST-01
async function getAllProducts(req, res, next) {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const categoryId = req.query.category_id ? Number(req.query.category_id) : null;

    const where = {};
    if (categoryId && !Number.isNaN(categoryId)) {
      where.category_id = categoryId;
    }

    if (search) {
      where[Op.or] = [
        { name: { [Op.iLike]: `%${search}%` } },
        { '$category.name$': { [Op.iLike]: `%${search}%` } },
      ];
    }

    const products = await Product.findAll({
      where,
      include: [
        {
          model: Category,
          as: 'category',
          attributes: ['id', 'name'],
          required: false,
        },
        {
          model: ProductAttribute,
          as: 'attributes',
          attributes: ['id', 'attribute_key', 'attribute_value'],
        },
      ],
      order: [
        ['id', 'ASC'],
        [{ model: ProductAttribute, as: 'attributes' }, 'id', 'ASC'],
      ],
    });

    return res.status(200).json({
      success: true,
      message: 'Daftar produk berhasil dimuat.',
      data: products,
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/products/:id — REQ-CUST-02
async function getProductById(req, res, next) {
  try {
    const product = await Product.findByPk(req.params.id, {
      include: [
        {
          model: Category,
          as: 'category',
          attributes: ['id', 'name', 'description'],
        },
        {
          model: ProductAttribute,
          as: 'attributes',
          attributes: ['id', 'attribute_key', 'attribute_value'],
        },
      ],
      order: [[{ model: ProductAttribute, as: 'attributes' }, 'id', 'ASC']],
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Produk tidak ditemukan.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Detail produk berhasil dimuat.',
      data: product,
    });
  } catch (error) {
    next(error);
  }
}

// POST /api/products — REQ-PROD-03 & REQ-PROD-04
async function createProduct(req, res, next) {
  const transaction = await sequelize.transaction();
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const description =
      typeof req.body.description === 'string' ? req.body.description.trim() : null;
    const categoryId = Number(req.body.category_id);
    const price = Number(req.body.price);
    const stock = req.body.stock !== undefined && req.body.stock !== '' ? Number(req.body.stock) : 0;
    const minStock =
      req.body.min_stock !== undefined && req.body.min_stock !== ''
        ? Number(req.body.min_stock)
        : 5;

    if (!name) {
      await transaction.rollback();
      cleanupUploadedFile(req.file);
      return res.status(400).json({
        success: false,
        message: 'Nama produk wajib diisi.',
      });
    }

    if (!Number.isInteger(categoryId) || categoryId <= 0) {
      await transaction.rollback();
      cleanupUploadedFile(req.file);
      return res.status(400).json({
        success: false,
        message: 'Kategori produk wajib dipilih.',
      });
    }

    const categoryExists = await Category.findByPk(categoryId, { transaction });
    if (!categoryExists) {
      await transaction.rollback();
      cleanupUploadedFile(req.file);
      return res.status(400).json({
        success: false,
        message: 'Kategori yang dipilih tidak ditemukan.',
      });
    }

    if (Number.isNaN(price) || price <= 0) {
      await transaction.rollback();
      cleanupUploadedFile(req.file);
      return res.status(400).json({
        success: false,
        message: 'Harga produk wajib berupa angka lebih dari 0.',
      });
    }

    if (!Number.isInteger(stock) || stock < 0) {
      await transaction.rollback();
      cleanupUploadedFile(req.file);
      return res.status(400).json({
        success: false,
        message: 'Stok produk wajib berupa bilangan bulat minimal 0.',
      });
    }

    if (!Number.isInteger(minStock) || minStock < 0) {
      await transaction.rollback();
      cleanupUploadedFile(req.file);
      return res.status(400).json({
        success: false,
        message: 'Batas minimum stok (min_stock) wajib berupa bilangan bulat minimal 0.',
      });
    }

    const attrResult = parseProductAttributes(req.body.attributes);
    if (!attrResult.valid) {
      await transaction.rollback();
      cleanupUploadedFile(req.file);
      return res.status(400).json({
        success: false,
        message: attrResult.message,
      });
    }

    const imageUrl = req.file ? `/uploads/${req.file.filename}` : null;

    const newProduct = await Product.create(
      {
        category_id: categoryId,
        name,
        description: description || null,
        price,
        stock,
        min_stock: minStock,
        image_url: imageUrl,
      },
      { transaction }
    );

    if (attrResult.value.length > 0) {
      await ProductAttribute.bulkCreate(
        attrResult.value.map((attr) => ({
          product_id: newProduct.id,
          attribute_key: attr.attribute_key,
          attribute_value: attr.attribute_value,
        })),
        { transaction }
      );
    }

    await transaction.commit();

    const createdWithRelations = await Product.findByPk(newProduct.id, {
      include: [
        { model: Category, as: 'category', attributes: ['id', 'name'] },
        { model: ProductAttribute, as: 'attributes', attributes: ['id', 'attribute_key', 'attribute_value'] },
      ],
    });

    return res.status(201).json({
      success: true,
      message: 'Produk berhasil ditambahkan.',
      data: createdWithRelations,
    });
  } catch (error) {
    await transaction.rollback();
    cleanupUploadedFile(req.file);
    next(error);
  }
}

// PUT /api/products/:id — REQ-PROD-05 & REQ-STK-04 (mendukung partial update min_stock)
async function updateProduct(req, res, next) {
  const transaction = await sequelize.transaction();
  try {
    const product = await Product.findByPk(req.params.id, { transaction });
    if (!product) {
      await transaction.rollback();
      cleanupUploadedFile(req.file);
      return res.status(404).json({
        success: false,
        message: 'Produk tidak ditemukan.',
      });
    }

    const updatePayload = {};

    if (req.body.name !== undefined) {
      const name = String(req.body.name).trim();
      if (!name) {
        await transaction.rollback();
        cleanupUploadedFile(req.file);
        return res.status(400).json({
          success: false,
          message: 'Nama produk tidak boleh kosong.',
        });
      }
      updatePayload.name = name;
    }

    if (req.body.description !== undefined) {
      updatePayload.description =
        req.body.description === null ? null : String(req.body.description).trim() || null;
    }

    if (req.body.category_id !== undefined) {
      const categoryId = Number(req.body.category_id);
      if (!Number.isInteger(categoryId) || categoryId <= 0) {
        await transaction.rollback();
        cleanupUploadedFile(req.file);
        return res.status(400).json({
          success: false,
          message: 'Kategori produk tidak valid.',
        });
      }
      const categoryExists = await Category.findByPk(categoryId, { transaction });
      if (!categoryExists) {
        await transaction.rollback();
        cleanupUploadedFile(req.file);
        return res.status(400).json({
          success: false,
          message: 'Kategori yang dipilih tidak ditemukan.',
        });
      }
      updatePayload.category_id = categoryId;
    }

    if (req.body.price !== undefined) {
      const price = Number(req.body.price);
      if (Number.isNaN(price) || price <= 0) {
        await transaction.rollback();
        cleanupUploadedFile(req.file);
        return res.status(400).json({
          success: false,
          message: 'Harga produk wajib berupa angka lebih dari 0.',
        });
      }
      updatePayload.price = price;
    }

    if (req.body.stock !== undefined) {
      const stock = Number(req.body.stock);
      if (!Number.isInteger(stock) || stock < 0) {
        await transaction.rollback();
        cleanupUploadedFile(req.file);
        return res.status(400).json({
          success: false,
          message: 'Stok produk wajib berupa bilangan bulat minimal 0.',
        });
      }
      updatePayload.stock = stock;
    }

    if (req.body.min_stock !== undefined) {
      const minStock = Number(req.body.min_stock);
      if (!Number.isInteger(minStock) || minStock < 0) {
        await transaction.rollback();
        cleanupUploadedFile(req.file);
        return res.status(400).json({
          success: false,
          message: 'Batas minimum stok (min_stock) wajib berupa bilangan bulat minimal 0.',
        });
      }
      updatePayload.min_stock = minStock;
    }

    const attrResult = parseProductAttributes(req.body.attributes);
    if (!attrResult.valid) {
      await transaction.rollback();
      cleanupUploadedFile(req.file);
      return res.status(400).json({
        success: false,
        message: attrResult.message,
      });
    }

    const oldImageUrl = product.image_url;
    if (req.file) {
      updatePayload.image_url = `/uploads/${req.file.filename}`;
    }

    if (Object.keys(updatePayload).length > 0) {
      await product.update(updatePayload, { transaction });
    }

    // Jika field attributes dikirim, ganti seluruh spesifikasi dinamis produk terkait
    if (attrResult.provided) {
      await ProductAttribute.destroy({
        where: { product_id: product.id },
        transaction,
      });

      if (attrResult.value.length > 0) {
        await ProductAttribute.bulkCreate(
          attrResult.value.map((attr) => ({
            product_id: product.id,
            attribute_key: attr.attribute_key,
            attribute_value: attr.attribute_value,
          })),
          { transaction }
        );
      }
    }

    await transaction.commit();

    // Hapus foto lama setelah pembaruan database berhasil
    if (req.file && oldImageUrl) {
      removeLocalImage(oldImageUrl);
    }

    const updatedWithRelations = await Product.findByPk(product.id, {
      include: [
        { model: Category, as: 'category', attributes: ['id', 'name'] },
        { model: ProductAttribute, as: 'attributes', attributes: ['id', 'attribute_key', 'attribute_value'] },
      ],
      order: [[{ model: ProductAttribute, as: 'attributes' }, 'id', 'ASC']],
    });

    return res.status(200).json({
      success: true,
      message: 'Produk berhasil diperbarui.',
      data: updatedWithRelations,
    });
  } catch (error) {
    await transaction.rollback();
    cleanupUploadedFile(req.file);
    next(error);
  }
}

// DELETE /api/products/:id — REQ-PROD-06 (Tolak jika sudah tercatat di order_items)
async function deleteProduct(req, res, next) {
  try {
    const product = await Product.findByPk(req.params.id);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Produk tidak ditemukan.',
      });
    }

    const orderItemCount = await OrderItem.count({
      where: { product_id: product.id },
    });

    if (orderItemCount > 0) {
      return res.status(400).json({
        success: false,
        message: 'Produk tidak dapat dihapus karena sudah tercatat dalam riwayat transaksi pesanan.',
      });
    }

    const oldImageUrl = product.image_url;
    await product.destroy();

    if (oldImageUrl) {
      removeLocalImage(oldImageUrl);
    }

    return res.status(200).json({
      success: true,
      message: 'Produk berhasil dihapus.',
      data: { id: product.id },
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
};