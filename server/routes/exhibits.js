import { Router } from 'express';
import { createCourtExhibit } from '../controllers/exhibitController.js';
import { authenticateJWT } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';

const router = Router();

router.use(authenticateJWT);
router.post('/', requireRole('Judge'), createCourtExhibit);

export default router;
