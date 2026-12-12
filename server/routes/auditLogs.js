import { Router } from 'express';
import {
  deleteAuditLog,
  listAuditLogs,
  updateAuditLog,
} from '../controllers/auditLogController.js';
import { authenticateJWT } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';

const router = Router();

router.use(authenticateJWT);
router.get('/', requireRole('Admin'), listAuditLogs);
router.patch('/:id', requireRole('Admin'), updateAuditLog);
router.delete('/:id', requireRole('Admin'), deleteAuditLog);

export default router;
