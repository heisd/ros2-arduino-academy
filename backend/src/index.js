import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { initDatabase, getStorageMode } from './db/pool.js';
import learnerRoutes from './routes/learner.js';
import discussionRoutes from './routes/discussions.js';

const app = express();
const PORT = Number(process.env.PORT) || 4000;

const allowedOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      // Allow server-to-server, curl, or localhost dev, plus configured Vercel domains
      if (!origin || allowedOrigins.length === 0) {
        return callback(null, true);
      }
      if (
        allowedOrigins.includes(origin) ||
        origin.endsWith('.vercel.app') ||
        origin.startsWith('http://localhost:') ||
        origin.startsWith('http://127.0.0.1:')
      ) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'ros2-arduino-academy-api',
    storage: getStorageMode(),
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/learner', learnerRoutes);
app.use('/api/discussions', discussionRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Not Found' });
});

app.use((err, req, res, _next) => {
  console.error('[API Error]', err);
  res.status(500).json({ error: 'Internal Server Error' });
});

await initDatabase();

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[API] RoboStudio backend listening on http://0.0.0.0:${PORT} (storage: ${getStorageMode()})`);
});
