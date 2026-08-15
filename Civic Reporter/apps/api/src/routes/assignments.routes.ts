import { Router } from 'express';
import { authenticateToken } from '../middleware/auth';
import { listAssignments, createAssignment, updateAssignment } from '../controllers/assignments.controller';

const router = Router();

// /api/assignments/*
router.get('/', authenticateToken, listAssignments);
router.post('/', authenticateToken, createAssignment);
router.put('/:id', authenticateToken, updateAssignment);

export default router;
