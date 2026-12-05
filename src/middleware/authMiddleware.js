const jwt = require('jsonwebtoken');
const { User } = require('../models');

// Memverifikasi header Authorization: Bearer <access_token>
async function authenticateToken(req, res, next) {
  try {
    const authHeader = req.headers['authorization'];
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Akses ditolak. Access Token tidak ditemukan.',
      });
    }

    const token = authHeader.split(' ')[1];
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    } catch (err) {
      return res.status(401).json({
        success: false,
        message: 'Access Token tidak valid atau telah kedaluwarsa.',
      });
    }

    // Pastikan akun masih ada di database dan berstatus Aktif
    const user = await User.findByPk(decoded.id, {
      attributes: ['id', 'name', 'email', 'role', 'status'],
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Akun pengguna tidak ditemukan.',
      });
    }

    if (user.status !== 'Aktif') {
      return res.status(401).json({
        success: false,
        message: 'Akun Anda berstatus Nonaktif. Silakan hubungi Admin.',
      });
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

// Memvalidasi hak akses berdasarkan peran (Admin / Customer)
function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Akses ditolak. Anda tidak memiliki hak akses untuk fitur ini.',
      });
    }
    next();
  };
}

module.exports = {
  authenticateToken,
  authorizeRoles,
};