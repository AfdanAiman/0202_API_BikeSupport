const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');

// Profil akun yang sedang login (Admin & Customer) — wajib didaftarkan sebelum /:id
router.get('/me', authenticateToken, userController.getMyProfile);

// Daftar pengguna, tambah akun baru, dan hapus akun khusus Admin
router.get('/', authenticateToken, authorizeRoles('Admin'), userController.getAllUsers);
router.post('/', authenticateToken, authorizeRoles('Admin'), userController.createUser);
router.delete('/:id', authenticateToken, authorizeRoles('Admin'), userController.deleteUser);

// Detail dan pembaruan akun (Admin dapat kelola semua; Customer hanya akun sendiri)
router.get('/:id', authenticateToken, userController.getUserById);
router.put('/:id', authenticateToken, userController.updateUser);

module.exports = router;