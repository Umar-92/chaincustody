import { Router } from 'express';
import {
  createUser,
  listUserDirectory,
  listUsers,
  updateUserRole,
} from '../controllers/userController.js';
import { authenticateJWT } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { auditLogger } from '../middleware/auditLogger.js';

const router = Router();

router.use(authenticateJWT);

router.get('/directory', listUserDirectory);
router.get('/', requireRole('Admin'), auditLogger('READ', 'users'), listUsers);
router.post('/', requireRole('Admin'), auditLogger('WRITE', 'users'), createUser);
router.patch('/:id/role', requireRole('Admin'), auditLogger('UPDATE', 'users'), updateUserRole);

export default router;
