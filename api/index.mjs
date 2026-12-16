import 'dotenv/config';
import path from 'node:path';
import { createApiApp } from '../server/apiApp.mjs';

const app = createApiApp();

/**
 * Reconstruct the original /api/* request path when Vercel rewrites /api/(.*) -> /api/index?__vercel_path=$1
 */
export default function handler(req, res) {
  if (typeof req.url === 'string') {
    const parsed = new URL(req.url, 'http://localhost');
    const rewrittenPath = parsed.searchParams.get('__vercel_path');
    if (rewrittenPath !== null) {
      parsed.searchParams.delete('__vercel_path');
      const remainingQuery = parsed.searchParams.toString();
      const rawNormalized = path.posix.normalize(`/api/${rewrittenPath.replace(/^\/+/, '')}`);
      const safePath = rawNormalized.startsWith('/api/') || rawNormalized === '/api' ? rawNormalized : '/api';
      req.url = `${safePath}${remainingQuery ? `?${remainingQuery}` : ''}`;
    }
  }
  return app(req, res);
}
