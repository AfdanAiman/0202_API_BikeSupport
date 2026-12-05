const { Op } = require('sequelize');
const { Category, Product } = require('../models');

// Helper untuk memvalidasi & mem-parsing kolom JSON extra_attributes
function parseExtraAttributes(raw) {
  if (raw === undefined || raw === null || raw === '') {
    return { valid: true, value: null };
  }

  let parsed = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      return { valid: false, message: 'Format JSON extra_attributes tidak valid.' };
    }
  }

  if (typeof parsed !== 'object' || Array.isArray(parsed) || parsed === null) {
    return {
      valid: false,
      message: 'extra_attributes harus berupa objek pasangan key-value JSON.',
    };
  }

  // Bersihkan pasangan key kosong
  const cleaned = {};
  for (const [k, v] of Object.entries(parsed)) {
    const key = String(k).trim();
    if (key) {
      cleaned[key] = v === null || v === undefined ? '' : String(v).trim();
    }
  }

  return {
    valid: true,
    value: Object.keys(cleaned).length > 0 ? cleaned : null,
  };
}

// GET /api/categories — REQ-CAT-01, REQ-CAT-02, REQ-CUST-01
async function getAllCategories(req, res, next) {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const where = {};

    if (search) {
      where.name = { [Op.iLike]: `%${search}%` };
    }

    const categories = await Category.findAll({
      where,
      order: [['id', 'ASC']],
    });

    return res.status(200).json({
      success: true,
      message: 'Daftar kategori berhasil dimuat.',
      data: categories,
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/categories/:id
async function getCategoryById(req, res, next) {
  try {
    const category = await Category.findByPk(req.params.id);
    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Kategori tidak ditemukan.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Detail kategori berhasil dimuat.',
      data: category,
    });
  } catch (error) {
    next(error);
  }
}

// POST /api/categories — REQ-CAT-03
async function createCategory(req, res, next) {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const description =
      typeof req.body.description === 'string' ? req.body.description.trim() : null;

    if (!name) {
      return res.status(400).json({
        success: false,
        message: 'Nama kategori wajib diisi.',
      });
    }

    const extraResult = parseExtraAttributes(req.body.extra_attributes);
    if (!extraResult.valid) {
      return res.status(400).json({
        success: false,
        message: extraResult.message,
      });
    }

    const newCategory = await Category.create({
      name,
      description: description || null,
      extra_attributes: extraResult.value,
    });

    return res.status(201).json({
      success: true,
      message: 'Kategori berhasil ditambahkan.',
      data: newCategory,
    });
  } catch (error) {
    next(error);
  }
}

// PUT /api/categories/:id — REQ-CAT-04
async function updateCategory(req, res, next) {
  try {
    const category = await Category.findByPk(req.params.id);
    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Kategori tidak ditemukan.',
      });
    }

    const name =
      req.body.name !== undefined
        ? String(req.body.name).trim()
        : category.name;

    if (!name) {
      return res.status(400).json({
        success: false,
        message: 'Nama kategori wajib diisi.',
      });
    }

    const description =
      req.body.description !== undefined
        ? req.body.description === null
          ? null
          : String(req.body.description).trim() || null
        : category.description;

    let extraAttributes = category.extra_attributes;
    if (req.body.extra_attributes !== undefined) {
      const extraResult = parseExtraAttributes(req.body.extra_attributes);
      if (!extraResult.valid) {
        return res.status(400).json({
          success: false,
          message: extraResult.message,
        });
      }
      extraAttributes = extraResult.value;
    }

    await category.update({
      name,
      description,
      extra_attributes: extraAttributes,
    });

    return res.status(200).json({
      success: true,
      message: 'Kategori berhasil diperbarui.',
      data: category,
    });
  } catch (error) {
    next(error);
  }
}

// DELETE /api/categories/:id — REQ-CAT-05 (Tolak jika masih digunakan oleh produk)
async function deleteCategory(req, res, next) {
  try {
    const category = await Category.findByPk(req.params.id);
    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Kategori tidak ditemukan.',
      });
    }

    const productCount = await Product.count({
      where: { category_id: category.id },
    });

    if (productCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Kategori tidak dapat dihapus karena masih digunakan oleh ${productCount} produk aktif.`,
      });
    }

    await category.destroy();

    return res.status(200).json({
      success: true,
      message: 'Kategori berhasil dihapus.',
      data: { id: category.id },
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getAllCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
};