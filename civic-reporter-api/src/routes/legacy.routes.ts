import { Router } from 'express';
import { upload } from '../middleware/upload';
import { register } from '../controllers/auth.controller';
import {
  legacyCreateReport,
  legacyListReports,
  legacyPatchReportStatus,
  legacyCreateAssignment
} from '../controllers/legacy.controller';

const router = Router();

// ---------------------------------------------------------------------------
// LEGACY unauthenticated endpoints — kept for backward compatibility only.
// Do not add new features here. These will be removed in a future cleanup.
// ---------------------------------------------------------------------------

router.post('/auth/register', register);
router.post('/reports', upload.single('media'), legacyCreateReport);
router.get('/reports', legacyListReports);
router.patch('/reports/:id/status', legacyPatchReportStatus);
router.post('/assignments', legacyCreateAssignment);

export default router;
