import { Router } from 'express';
import { getContext } from '../controllers/weather.controller';
import { authenticateToken } from '../middleware/auth';

const router = Router();

// Endpoint for fetching weather context (requires auth, typical for admin dashboard)
router.get('/context', authenticateToken, getContext);


export default router;
