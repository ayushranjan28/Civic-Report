import { Router } from 'express';
import { authenticateToken } from '../middleware/auth';
import { listIncidents, attachReport, detachReport } from '../controllers/incidents.controller';

const router = Router();

router.get('/', authenticateToken, listIncidents);
router.post('/attach', authenticateToken, attachReport);
router.post('/detach', authenticateToken, detachReport);

export default router;
