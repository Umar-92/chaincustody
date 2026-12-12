import { Router } from 'express';
import {
  createTransfer,
  deleteTransfer,
  updateTransfer,
} from '../controllers/transferController.js';
import { authenticateJWT } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';

const router = Router();

router.use(authenticateJWT);
router.post('/', requireRole('Officer', 'LabTech'), createTransfer);
router.patch('/:id', updateTransfer);
router.delete('/:id', deleteTransfer);

export default router;
