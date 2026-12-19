import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import express, { type NextFunction, type Request, type Response } from 'express';
import { loadTransactions } from './transactions.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'web', 'dist');
const pin = process.env.APP_PIN;
if (!pin) throw new Error('APP_PIN is not set in .env');

const sessions = new Set<string>();
const app = express();

app.use(compression());
app.use(express.json());

app.post('/api/login', (req: Request, res: Response) => {
  if (String(req.body?.pin ?? '') !== pin) {
    res.status(401).json({ error: 'Wrong PIN' });
    return;
  }
  const token = crypto.randomBytes(32).toString('hex');
  sessions.add(token);
  res.json({ token });
});

function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const token = (req.headers.authorization ?? '').replace('Bearer ', '');
  if (!sessions.has(token)) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  next();
}

app.get('/api/transactions', requireAuth, async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await loadTransactions());
  } catch (err) {
    next(err);
  }
});

app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'Not found' });
});

app.use(express.static(dist));
app.use((req: Request, res: Response, next: NextFunction) => {
  if (req.method !== 'GET') return next();
  res.sendFile(path.join(dist, 'index.html'), (err) => {
    if (err) next();
  });
});

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: err instanceof Error ? err.message : 'Server error' });
});

const port = Number(process.env.PORT) || 8787;
app.listen(port, '0.0.0.0', () => {
  console.log(`Money visualizer running on http://0.0.0.0:${port}`);
});
