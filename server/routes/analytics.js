import { Router } from 'express';
import { getAnalyticsOverview } from '../controllers/analyticsController.js';
import { authenticateJWT } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';

const router = Router();

router.use(authenticateJWT);
router.get('/overview', requireRole('Admin'), getAnalyticsOverview);

export default router;
