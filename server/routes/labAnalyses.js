import { Router } from 'express';
import { createLabAnalysis } from '../controllers/labAnalysisController.js';
import { authenticateJWT } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';

const router = Router();

router.use(authenticateJWT);
router.post('/', requireRole('LabTech'), createLabAnalysis);

export default router;
