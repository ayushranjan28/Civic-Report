import { Router } from 'express';
import { login, register, signup } from '../controllers/auth.controller';

const router = Router();

// /api/auth/*
router.post('/login', login);
router.post('/register', register);
router.post('/signup', signup);

export default router;
