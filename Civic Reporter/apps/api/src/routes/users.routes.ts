import { Router } from 'express';
import { authenticateToken } from '../middleware/auth';
import { listUsers } from '../controllers/users.controller';

const router = Router();

// /api/users/*
router.get('/', authenticateToken, listUsers);

export default router;
