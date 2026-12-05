const express = require('express');
const router = express.Router();
const categoryController = require('../controllers/categoryController');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');

// Admin & Customer dapat membaca daftar kategori (untuk Kelola Kategori & Filter Katalog)
router.get('/', authenticateToken, categoryController.getAllCategories);
router.get('/:id', authenticateToken, categoryController.getCategoryById);

// Hanya Admin yang boleh membuat, mengubah, dan menghapus kategori
router.post('/', authenticateToken, authorizeRoles('Admin'), categoryController.createCategory);
router.put('/:id', authenticateToken, authorizeRoles('Admin'), categoryController.updateCategory);
router.delete('/:id', authenticateToken, authorizeRoles('Admin'), categoryController.deleteCategory);

module.exports = router;