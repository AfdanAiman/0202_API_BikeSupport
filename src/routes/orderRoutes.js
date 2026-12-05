const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

// Admin melihat semua pesanan; Customer otomatis difilter hanya melihat pesanannya sendiri
router.get('/', authenticateToken, orderController.getAllOrders);
router.get('/:id', authenticateToken, orderController.getOrderById);

// Checkout pesanan baru oleh Customer
router.post('/', authenticateToken, authorizeRoles('Customer'), orderController.createOrder);

// Customer: unggah foto bukti transfer (multipart); Admin: ubah status & extra_attributes (JSON)
router.put(
  '/:id',
  authenticateToken,
  upload.single('payment_proof'),
  orderController.updateOrder
);

// Hanya Admin yang boleh menghapus pesanan (wajib berstatus Dibatalkan)
router.delete('/:id', authenticateToken, authorizeRoles('Admin'), orderController.deleteOrder);

module.exports = router;