const express = require('express');
const router = express.Router();
const stockMovementController = require('../controllers/stockMovementController');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');

// Seluruh fitur manajemen stok & mutasi gudang hanya dapat diakses oleh Admin
router.use(authenticateToken, authorizeRoles('Admin'));

router.get('/', stockMovementController.getAllStockMovements);
router.get('/:id', stockMovementController.getStockMovementById);
router.post('/', stockMovementController.createStockMovement);
router.put('/:id', stockMovementController.updateStockMovement);
router.delete('/:id', stockMovementController.deleteStockMovement);

module.exports = router;