const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

router.get('/', authenticateToken, authorizeRoles('Admin'), orderController.getAllOrders);
router.get('/my', authenticateToken, authorizeRoles('Customer'), orderController.getMyOrders);
router.get('/:id', authenticateToken, orderController.getOrderById);
router.post('/', authenticateToken, authorizeRoles('Customer'), orderController.createOrder);
router.post(
  '/:id/payment-proof',
  authenticateToken,
  authorizeRoles('Customer'),
  upload.single('payment_proof'),
  orderController.uploadPaymentProof
);
router.put('/:id/cancel', authenticateToken, authorizeRoles('Customer'), orderController.cancelOrder);
router.put('/:id/status', authenticateToken, authorizeRoles('Admin'), orderController.updateOrderStatus);
router.delete('/:id', authenticateToken, authorizeRoles('Admin'), orderController.deleteOrder);

module.exports = router;