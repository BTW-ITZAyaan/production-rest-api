import './config/env';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import authRoutes from './modules/auth/auth.routes';
import userRoutes from './modules/users/user.routes';
import postRoutes from './modules/posts/post.routes';
import swaggerSpec from './swagger/docs';
import { logger } from './utils/logger';

const app = express();

// Behind a proxy (Render, Heroku, nginx), set TRUST_PROXY=1 so rate limiting sees the real client IP
const proxyHops = Number(process.env.TRUST_PROXY);
if (proxyHops > 0) app.set('trust proxy', proxyHops);

const windowMs = Number(process.env.RATE_LIMIT_WINDOW_MS) || 900000;

app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));
app.use(morgan('combined', { stream: { write: (line) => logger.http(line.trim()) } }));
app.use(rateLimit({ windowMs, limit: Number(process.env.RATE_LIMIT_MAX) || 100 }));
app.use(express.json({ limit: '100kb' }));

app.get('/', (_req, res) => {
  res.json({ name: 'Production REST API', status: 'ok', health: '/health', docs: '/api/docs' });
});
app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Stricter limit on failed attempts, to slow down password guessing
app.use('/api/auth', rateLimit({ windowMs, limit: 10, skipSuccessfulRequests: true }), authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/posts', postRoutes);

app.use((_req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

app.use((error: Error & { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
  const status = error.status && error.status < 500 ? error.status : 500;
  if (status === 500) {
    logger.error('Unhandled error:', error);
  }
  res.status(status).json({ error: status === 500 ? 'Internal server error' : error.message });
});

export default app;
