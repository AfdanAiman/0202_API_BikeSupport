const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

// Admin & Customer dapat membaca katalog dan detail produk
router.get('/', authenticateToken, productController.getAllProducts);
router.get('/:id', authenticateToken, productController.getProductById);

// Hanya Admin yang boleh menambah, mengubah (beserta foto), dan menghapus produk
router.post(
  '/',
  authenticateToken,
  authorizeRoles('Admin'),
  upload.single('image'),
  productController.createProduct
);
router.put(
  '/:id',
  authenticateToken,
  authorizeRoles('Admin'),
  upload.single('image'),
  productController.updateProduct
);
router.delete(
  '/:id',
  authenticateToken,
  authorizeRoles('Admin'),
  productController.deleteProduct
);

module.exports = router;