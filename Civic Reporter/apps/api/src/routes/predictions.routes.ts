import { Router } from 'express';
import { getActivePredictions, generatePrediction } from '../controllers/predictions.controller';
import { authenticateToken } from '../middleware/auth';

const router = Router();

// Endpoints (requires auth, predictions are for admin/staff)
router.get('/risk', authenticateToken, getActivePredictions);
router.post('/generate', authenticateToken, generatePrediction); // Admin only override, middleware could be stricter

export default router;
