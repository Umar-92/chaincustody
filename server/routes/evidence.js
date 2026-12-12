import { Router } from 'express';
import {
  createEvidence,
  getEvidenceByBarcode,
  getEvidenceTimeline,
  getMyEvidenceQueue,
  listEvidence,
} from '../controllers/evidenceController.js';
import { authenticateJWT } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { auditLogger } from '../middleware/auditLogger.js';

const router = Router();

router.use(authenticateJWT);

router.get('/', auditLogger('READ', 'evidenceitems'), listEvidence);
router.post('/', requireRole('Officer'), createEvidence);
router.get('/barcode/:barcodeId', auditLogger('READ', 'evidenceitems'), getEvidenceByBarcode);
router.get('/queue/mine', auditLogger('READ', 'evidenceitems'), getMyEvidenceQueue);
router.get('/:id/timeline', auditLogger('READ', 'evidenceitems'), getEvidenceTimeline);

export default router;
