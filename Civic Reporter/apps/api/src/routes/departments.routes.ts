import { Router } from 'express';
import { authenticateToken } from '../middleware/auth';
import { listDepartments, createDepartment } from '../controllers/departments.controller';

const router = Router();

// /api/departments/*
router.get('/', authenticateToken, listDepartments);
router.post('/', authenticateToken, createDepartment);

export default router;
