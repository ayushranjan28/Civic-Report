import { Router } from 'express';
import { seed } from '../controllers/admin.controller';

const router = Router();

// /api/admin/*
router.post('/seed', seed);

export default router;
