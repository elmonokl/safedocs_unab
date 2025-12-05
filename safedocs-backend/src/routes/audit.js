const express = require('express');
const router = express.Router();
const AuditController = require('../controllers/AuditController');
const { authenticateToken } = require('../middleware/auth');

// Rutas de auditoría
router.get('/', authenticateToken, AuditController.getMyAuditLogs);
router.get('/views', authenticateToken, AuditController.getDocumentViews);
router.get('/all', authenticateToken, AuditController.getAllAuditLogs);
router.get('/stats', authenticateToken, AuditController.getAuditStats);

module.exports = router;


