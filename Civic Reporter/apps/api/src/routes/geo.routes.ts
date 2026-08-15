import { Router } from 'express';
import { authenticateToken } from '../middleware/auth';
import { getGeoIncidents, getGeoHotspots } from '../geo/geoController';

const router = Router();

// All geo endpoints require authentication (admin/staff only — enforced in controller)
router.get('/incidents', authenticateToken, getGeoIncidents);
router.get('/hotspots', authenticateToken, getGeoHotspots);

export default router;
