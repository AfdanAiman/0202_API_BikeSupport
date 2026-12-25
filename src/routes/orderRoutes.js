const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

router.get('/', authenticateToken, orderController.getAllOrders);
router.get('/:id', authenticateToken, orderController.getOrderById);
router.post('/', authenticateToken, authorizeRoles('Customer'), orderController.createOrder);
router.put('/:id/cancel', authenticateToken, authorizeRoles('Customer'), orderController.cancelOrder);
router.put(
  '/:id',
  authenticateToken,
  upload.single('payment_proof'),
  orderController.updateOrder
);
router.delete('/:id', authenticateToken, authorizeRoles('Admin'), orderController.deleteOrder);

module.exports = router;