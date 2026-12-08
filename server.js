import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getJstDateString,
  loadCatalog,
  loadLatestPrices,
  loadHistory,
  runPriceUpdate
} from './scraper/engine.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const PORT = Number(process.env.PORT) || 3456;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

let isUpdating = false;
let lastError = null;
let progress = { step: 0, total: 8, percent: 0, message: '待機中' };

function triggerBackgroundUpdate() {
  if (isUpdating) return false;
  isUpdating = true;
  lastError = null;
  progress = { step: 0, total: 8, percent: 2, message: '最新価格の取得を開始しています...' };

  runPriceUpdate({
    onProgress: (p) => {
      progress = p;
    }
  })
    .then(({ latest }) => {
      console.log(
        `[GPU Tracker] 更新完了: ${latest.date} / ${latest.gpusWithPrices} GPU / ${latest.totalOffersMatched} offers (${(latest.durationMs / 1000).toFixed(1)}s)`
      );
    })
    .catch((err) => {
      lastError = err.message;
      console.error('[GPU Tracker] 更新エラー:', err);
    })
    .finally(() => {
      isUpdating = false;
    });

  return true;
}

function sendJson(res, statusCode, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url, `http://localhost:${PORT}`);
    const pathname = reqUrl.pathname;

    // API: Bootstrap (auto-updates if today's date != cached date)
    if (pathname === '/api/bootstrap' && req.method === 'GET') {
      const today = getJstDateString();
      const [catalog, latest, history] = await Promise.all([
        loadCatalog(),
        loadLatestPrices(),
        loadHistory()
      ]);

      const isStale = !latest || latest.date !== today;
      const autoUpdate = reqUrl.searchParams.get('auto') !== '0';
      if (isStale && autoUpdate && !isUpdating) {
        triggerBackgroundUpdate();
      }

      return sendJson(res, 200, {
        mode: 'local-server',
        today,
        isStale,
        isUpdating,
        progress,
        lastError,
        catalog,
        latest,
        history
      });
    }

    // API: Force manual refresh
    if (pathname === '/api/refresh' && req.method === 'POST') {
      const started = triggerBackgroundUpdate();
      return sendJson(res, 200, { started, isUpdating, progress });
    }

    // API: Poll update status
    if (pathname === '/api/status' && req.method === 'GET') {
      const latest = await loadLatestPrices();
      return sendJson(res, 200, {
        today: getJstDateString(),
        latestDate: latest?.date || null,
        updatedAt: latest?.updatedAt || null,
        isUpdating,
        progress,
        lastError
      });
    }

    // Static files from public/
    const safePath = path.normalize(pathname === '/' ? '/index.html' : pathname).replace(/^(\.\.[/\\])+/, '');
    let filePath = path.join(PUBLIC_DIR, safePath);
    if (!filePath.startsWith(PUBLIC_DIR)) {
      res.writeHead(403);
      return res.end('Forbidden');
    }

    try {
      const stat = await fs.stat(filePath);
      if (stat.isDirectory()) filePath = path.join(filePath, 'index.html');
      const data = await fs.readFile(filePath);
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': ext === '.json' ? 'no-store' : 'no-cache'
      });
      res.end(data);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
    }
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: err.message }));
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`\n=======================================================`);
  console.log(`  GPU Price & Benchmark Tracker 起動中`);
  console.log(`  URL: http://localhost:${PORT}`);
  console.log(`  終了するにはこのウィンドウを閉じてください (Ctrl+C)`);
  console.log(`=======================================================\n`);
});
