const http = require('http');
const fs = require('fs');
const path = require('path');
const { parseCookies, serveStatic, sendJson, parseBody, matchPath } = require('./lib/server-utils');
const { getSession } = require('./lib/session');

// Load .env
try {
  fs.readFileSync('.env', 'utf8').split('\n').forEach(line => {
    const m = line.match(/^([^#=\s][^=]*)=(.*)$/);
    if (m) process.env[m[1].trim()] = m[2].trim();
  });
} catch {}

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const UPLOADS_DIR = path.join(__dirname, 'uploads');

const routes = [
  ...require('./routes/auth'),
  ...require('./routes/admin'),
  ...require('./routes/sessions'),
  ...require('./routes/worker')
];

// Literal paths take priority over parameterized paths
routes.sort((a, b) => {
  const aParam = a.path.includes(':') ? 1 : 0;
  const bParam = b.path.includes(':') ? 1 : 0;
  return aParam - bParam;
});

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const pathname = url.pathname;

    // Serve uploaded photos
    if (req.method === 'GET' && pathname.startsWith('/uploads/')) {
      return serveStatic(res, path.join(UPLOADS_DIR, pathname.slice('/uploads/'.length)));
    }

    // Serve static files
    if (req.method === 'GET' && !pathname.startsWith('/api/')) {
      let filePath = path.join(PUBLIC_DIR, pathname);
      if (pathname.endsWith('/') || !path.extname(pathname)) {
        const candidates = [
          path.join(PUBLIC_DIR, pathname, 'index.html'),
          path.join(PUBLIC_DIR, pathname.replace(/\/$/, '') + '.html')
        ];
        filePath = candidates.find(p => fs.existsSync(p)) || candidates[0];
      }
      return serveStatic(res, filePath);
    }

    // API routing
    const cookies = parseCookies(req);
    const session = getSession(cookies.session);

    for (const route of routes) {
      if (route.method !== req.method) continue;
      const params = matchPath(route.path, pathname);
      if (params === null) continue;

      req.params = params;
      req.query = Object.fromEntries(url.searchParams);
      req.session = session;

      if (!['GET', 'DELETE'].includes(req.method)) {
        req.body = await parseBody(req);
      }

      await route.handler(req, res);
      return;
    }

    sendJson(res, 404, { error: '요청한 경로를 찾을 수 없습니다.' });
  } catch (err) {
    console.error('[서버 오류]', err);
    sendJson(res, 500, { error: '서버 내부 오류가 발생했습니다.' });
  }
});

// Initialize DB on startup
const { getDb } = require('./db/connection');
getDb();

server.listen(PORT, () => {
  console.log(`🚀 TBM 교육 관리 시스템 시작: http://localhost:${PORT}`);
});
