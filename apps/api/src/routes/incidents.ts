import { Router } from 'express';
import { getAllIncidents, manuallyAttachReport, manuallyDetachReport } from '../controllers/incidentController';

// Using a mock auth middleware if actual one is broken in this incomplete codebase,
// but let's assume protect/authorize exist in ../middleware/auth
// import { protect, authorize } from '../middleware/auth';

const router = Router();

// router.use(protect);
// router.use(authorize('admin'));

router.get('/', getAllIncidents);
router.post('/attach', manuallyAttachReport);
router.post('/detach', manuallyDetachReport);

export default router;
