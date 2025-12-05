const User = require('../models/User');
const Document = require('../models/Document');
const AuditLog = require('../models/AuditLog');
const Friendship = require('../models/Friendship');
const FriendRequest = require('../models/FriendRequest');
const fs = require('fs').promises;
// Validaciones ya son manejadas en rutas con handleValidationErrors
const { VALID_ROLES } = require('../constants');

class AdminController {
  // Obtener estadísticas generales del sistema
  static async getSystemStats(req, res, next) {
    try {
      const [userStats, documentStats, totalUsers, totalDocuments, officialDocuments] = await Promise.all([
        User.getUserStats(),
        Document.getStats(),
        User.countDocuments(),
        Document.countDocuments(),
        Document.countDocuments({ isOfficial: true })
      ]);
      
      res.json({
        success: true,
        data: {
          users: userStats,
          documents: documentStats[0] || {},
          summary: {
            totalUsers,
            totalDocuments,
            officialDocuments
          },
          system: {
            uptime: process.uptime(),
            memory: process.memoryUsage(),
            timestamp: new Date().toISOString()
          }
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // Obtener todos los usuarios (con paginación)
  static async getAllUsers(req, res, next) {
    try {
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;
      const role = req.query.role;
      const search = req.query.search;
      
      let query = { isActive: true };
      
      if (role) {
        query.role = role;
      }
      
      if (search) {
        query.$or = [
          { name: { $regex: search, $options: 'i' } },
          { email: { $regex: search, $options: 'i' } },
          { career: { $regex: search, $options: 'i' } }
        ];
      }
      
      const skip = (page - 1) * limit;
      
      const users = await User.find(query)
        .select('-password')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit);
      
      const total = await User.countDocuments(query);
      
      res.json({
        success: true,
        data: {
          users,
          pagination: {
            page,
            limit,
            total,
            pages: Math.ceil(total / limit)
          }
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // Cambiar rol de usuario
  static async changeUserRole(req, res, next) {
    try {
      const { userId } = req.params;
      const { newRole } = req.body;

      // Verificar que el rol sea válido
      if (!VALID_ROLES.includes(newRole)) {
        return res.status(400).json({
          success: false,
          message: 'Rol inválido'
        });
      }

      // Verificar que no se cambie el rol de un super admin (a menos que sea otro super admin)
      const targetUser = await User.findById(userId);
      if (!targetUser) {
        return res.status(404).json({
          success: false,
          message: 'Usuario no encontrado'
        });
      }

      // Verificar que el usuario actual sea super admin si intenta cambiar el rol de otro super admin
      const currentUser = await User.findById(req.user.userId);
      if (targetUser.role === 'super_admin' && currentUser.role !== 'super_admin') {
        return res.status(403).json({
          success: false,
          message: 'No puedes cambiar el rol de un super administrador'
        });
      }

      // Actualizar rol
      targetUser.role = newRole;
      await targetUser.save();

      res.json({
        success: true,
        message: 'Rol de usuario actualizado exitosamente',
        data: {
          user: targetUser.toPublicJSON()
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // Desactivar/activar usuario
  static async toggleUserStatus(req, res, next) {
    try {
      const { userId } = req.params;
      const { isActive } = req.body;

      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'Usuario no encontrado'
        });
      }

      // No permitir desactivar super admins
      if (user.role === 'super_admin' && !isActive) {
        return res.status(403).json({
          success: false,
          message: 'No puedes desactivar un super administrador'
        });
      }

      user.isActive = isActive;
      await user.save();

      res.json({
        success: true,
        message: `Usuario ${isActive ? 'activado' : 'desactivado'} exitosamente`,
        data: {
          user: user.toPublicJSON()
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // Obtener documentos reportados o problemáticos
  static async getReportedDocuments(req, res, next) {
    try {
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;
      
      const skip = (page - 1) * limit;
      
      // Por ahora, obtenemos documentos con 0 descargas (potencialmente problemáticos)
      const documents = await Document.find({ downloadsCount: 0, isPublic: true })
        .populate('author', 'name email role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit);
      
      const total = await Document.countDocuments({ downloadsCount: 0, isPublic: true });
      
      res.json({
        success: true,
        data: {
          documents,
          pagination: {
            page,
            limit,
            total,
            pages: Math.ceil(total / limit)
          }
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // Eliminar documento como admin
  static async deleteDocumentAsAdmin(req, res, next) {
    try {
      const { documentId } = req.params;
      const { reason } = req.body;

      const document = await Document.findById(documentId);
      if (!document) {
        return res.status(404).json({
          success: false,
          message: 'Documento no encontrado'
        });
      }

      // Eliminar archivo físico del sistema
      try {
        await fs.unlink(document.filePath);
      } catch (error) {
        console.warn('No se pudo eliminar el archivo físico:', error.message);
      }

      // Aquí podrías agregar lógica para notificar al usuario
      // y guardar el motivo de eliminación

      await Document.findByIdAndDelete(documentId);

      try {
        await AuditLog.createLog({
          userId: document.userId,
          actorId: req.user.userId,
          documentId: document._id,
          action: 'delete',
          description: `Documento "${document.title}" eliminado por administrador`,
          comment: reason || 'Eliminado desde Panel Admin'
        });
      } catch (auditError) {
        console.error('Error registrando auditoría de eliminación admin:', auditError);
      }

      res.json({
        success: true,
        message: 'Documento eliminado por administrador',
        data: {
          deletedDocument: {
            id: documentId,
            title: document.title,
            reason: reason || 'Eliminado por administrador'
          }
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // Eliminar usuario (solo admins) con limpieza y auditoría
  static async deleteUser(req, res, next) {
    try {
      const { userId } = req.params;
      const adminId = req.user.userId;

      if (!userId) {
        return res.status(400).json({ success: false, message: 'userId requerido' });
      }

      const targetUser = await User.findById(userId);
      if (!targetUser) {
        return res.status(404).json({ success: false, message: 'Usuario no encontrado' });
      }

      // No permitir eliminar super_admin si el solicitante no es super_admin
      if (targetUser.role === 'super_admin' && req.user.role !== 'super_admin') {
        return res.status(403).json({ success: false, message: 'No puedes eliminar un super administrador' });
      }

      // Eliminar relaciones de amistad y solicitudes
      await Promise.all([
        Friendship.deleteMany({
          $or: [
            { user1Id: userId },
            { user2Id: userId }
          ]
        }),
        FriendRequest.deleteMany({
          $or: [
            { senderId: userId },
            { receiverId: userId }
          ]
        })
      ]);

      // Obtener documentos del usuario
      const documents = await Document.find({ userId: userId });

      // Registrar evento de baja de cuenta
      try {
        await AuditLog.createLog({
          userId: userId,
          actorId: adminId,
          action: 'account_delete',
          description: `Cuenta eliminada por administrador`,
          comment: targetUser.email || ''
        });
      } catch (auditError) {
        console.error('Error registrando eliminación de cuenta en auditoría:', auditError);
      }

      // Registrar eliminación de documentos asociados
      if (documents.length > 0) {
        const auditLogs = documents.map((doc) => AuditLog.createLog({
          userId: userId,
          actorId: adminId,
          documentId: doc._id,
          action: 'delete',
          description: `Documento "${doc.title}" eliminado al borrar la cuenta`,
          comment: doc.fileName ? `Archivo: ${doc.fileName}` : ''
        }));
        await Promise.allSettled(auditLogs);
      }

      // Eliminar archivos físicos
      const deletePromises = documents.map(async (doc) => {
        try {
          if (doc.filePath) {
            await fs.unlink(doc.filePath).catch(() => {
              console.error(`Error eliminando archivo ${doc.filePath}`);
            });
          }
        } catch (error) {
          console.error(`Error eliminando archivo ${doc.filePath}:`, error);
        }
      });
      await Promise.all(deletePromises);

      // Eliminar documentos y usuario
      await Document.deleteMany({ userId: userId });
      await User.findByIdAndDelete(userId);

      res.json({
        success: true,
        message: 'Usuario eliminado exitosamente'
      });
    } catch (error) {
      next(error);
    }
  }

  // Auditoría: obtener acciones relevantes (descargas, eliminaciones, bajas de cuenta) con filtro por usuario
  static async getAuditActivity(req, res, next) {
    try {
      const { page = 1, limit = 20, action, userEmail } = req.query;

      const numericLimit = Math.min(parseInt(limit, 10) || 20, 100);
      const numericPage = Math.max(parseInt(page, 10) || 1, 1);

      const filters = {};
      const requestedAction = action && ['delete', 'account_delete'].includes(action) ? action : null;
      const defaultActions = ['delete', 'account_delete'];
      filters.action = requestedAction ? requestedAction : { $in: defaultActions };

      if (userEmail) {
        const user = await User.findOne({ email: userEmail.toLowerCase().trim() }).select('_id');
        if (!user) {
          return res.json({
            success: true,
            data: {
              logs: [],
              pagination: { page: numericPage, limit: numericLimit, total: 0, totalPages: 0 }
            }
          });
        }
        filters.actorId = user._id;
      }

      // Si no se pidió acción específica, para las eliminaciones solo mostrar las asociadas a baja de cuenta
      const deleteFilter =
        !requestedAction
          ? {
              $or: [
                { description: { $regex: /eliminar la cuenta/i } },
                { comment: { $regex: /eliminar la cuenta/i } }
              ]
            }
          : {};

      const effectiveFilters =
        filters.action === 'delete' || (filters.action.$in && filters.action.$in.includes('delete'))
          ? { ...filters, ...(filters.action === 'delete' ? deleteFilter : {}) }
          : filters;

      const [logs, total] = await Promise.all([
        AuditLog.find(filters)
          .populate('actor', 'name email')
          .populate('document', 'title fileName')
          .sort({ createdAt: -1 })
          .skip((numericPage - 1) * numericLimit)
          .limit(numericLimit),
        AuditLog.countDocuments(filters)
      ]);

      res.json({
        success: true,
        data: {
          logs: logs.map(log => ({
            id: log._id,
            action: log.action,
            actor: {
              id: log.actor?._id,
              name: log.actor?.name || 'Usuario eliminado',
              email: log.actor?.email || 'Email no disponible'
            },
            document: log.document ? {
              id: log.document._id,
              title: log.document.title || log.document.fileName || 'Documento',
              fileName: log.document.fileName
            } : null,
            description: log.description,
            comment: log.comment,
            createdAt: log.createdAt
          })),
          pagination: {
            page: numericPage,
            limit: numericLimit,
            total,
            totalPages: Math.ceil(total / numericLimit)
          }
        }
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = AdminController;
