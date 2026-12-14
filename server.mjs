import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import healthHandler from './api/health.js';
import authHandler from './api/auth.js';
import testsHandler from './api/tests.js';
import progressHandler from './api/progress.js';
import logsHandler from './api/logs.js';
import aiHandler from './api/ai.js';

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

const API_ROUTES = {
  '/api/health': healthHandler,
  '/api/auth': authHandler,
  '/api/tests': testsHandler,
  '/api/progress': progressHandler,
  '/api/logs': logsHandler,
  '/api/ai': aiHandler
};

function enhanceResponse(res) {
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (data) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(data));
    return res;
  };
  return res;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  if (API_ROUTES[pathname]) {
    req.query = Object.fromEntries(url.searchParams.entries());
    enhanceResponse(res);
    return API_ROUTES[pathname](req, res);
  }

  let filePath = path.join(
    PUBLIC_DIR,
    pathname === '/' ? 'index.html' : pathname
  );
  if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath)) {
    filePath = path.join(PUBLIC_DIR, 'index.html');
  }
  if (fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream'
  });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, () => {
  console.log(`TOEIC Reading 伺服器運行中: http://localhost:${PORT}`);
});
