import { Router } from 'express';
import { authenticateToken } from '../middleware/auth';
import { upload } from '../middleware/upload';
import { createReport, listReports, getMyReports, getUnassignedReports, getReport, updateReport } from '../controllers/reports.controller';

const router = Router();

// /api/reports/*
router.post('/', authenticateToken, upload.single('media'), createReport);
router.get('/', authenticateToken, listReports);
router.get('/my-reports', authenticateToken, getMyReports);
router.get('/unassigned', authenticateToken, getUnassignedReports);
router.get('/:id', authenticateToken, getReport);
router.put('/:id', authenticateToken, updateReport);

export default router;
