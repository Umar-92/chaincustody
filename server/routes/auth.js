import { Router } from 'express';
import { demoLogin, getMe, login } from '../controllers/authController.js';
import { authenticateJWT } from '../middleware/auth.js';
import { auditLogger } from '../middleware/auditLogger.js';

const router = Router();

router.post('/login', auditLogger('READ', 'users'), login);
router.post('/demo-login', auditLogger('READ', 'users'), demoLogin);
router.get('/me', authenticateJWT, getMe);

export default router;
