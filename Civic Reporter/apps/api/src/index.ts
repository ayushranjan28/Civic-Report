import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import http from 'http';
import path from 'path';
import { initSocket } from './socket';

import authRoutes from './routes/auth.routes';
import reportsRoutes from './routes/reports.routes';
import assignmentsRoutes from './routes/assignments.routes';
import departmentsRoutes from './routes/departments.routes';
import adminRoutes from './routes/admin.routes';
import legacyRoutes from './routes/legacy.routes';
import usersRoutes from './routes/users.routes';
import incidentsRoutes from './routes/incidents.routes';
import geoRoutes from './routes/geo.routes';
import weatherRoutes from './routes/weather.routes';
import predictionRoutes from './routes/predictions.routes';


const app = express();
const server = http.createServer(app);

// Initialize Socket.io
initSocket(server);

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Static local uploads (replace with S3/GCS in prod)
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

// Health check
app.get('/health', (_req, res) => res.json({ ok: true }));

// V1 API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/assignments', assignmentsRoutes);
app.use('/api/departments', departmentsRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/incidents', incidentsRoutes);
app.use('/api/geo', geoRoutes);
app.use('/api/weather', weatherRoutes);
app.use('/api/predictions', predictionRoutes);

// Legacy routes (without /api prefix or deprecated versions)
app.use('/', legacyRoutes);

const PORT = process.env.PORT || 4000;
server.listen(PORT, async () => {
  // eslint-disable-next-line no-console
  console.log(`API listening on http://localhost:${PORT}`);
  
  // Create demo accounts on startup
  try {
    const { exec } = await import('child_process');
    const { promisify } = await import('util');
    const execAsync = promisify(exec);
    
    await execAsync('npm run create:demo', { 
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: process.env.DATABASE_URL }
    });
    console.log('✅ Demo accounts ready');
  } catch (e) {
    console.log('ℹ️  Demo accounts already exist or failed to create');
  }
});
