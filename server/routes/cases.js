import { Router } from 'express';
import {
  createCase,
  getCaseByNumber,
  getCaseEvidence,
  listCases,
} from '../controllers/caseController.js';
import { authenticateJWT } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { auditLogger } from '../middleware/auditLogger.js';

const router = Router();

router.use(authenticateJWT);

router.get('/', auditLogger('READ', 'cases'), listCases);
router.post('/', requireRole('Officer', 'Admin'), auditLogger('WRITE', 'cases'), createCase);
router.get('/:caseId/evidence', auditLogger('READ', 'evidenceitems'), getCaseEvidence);
router.get('/:caseNumber', auditLogger('READ', 'cases'), getCaseByNumber);

export default router;
