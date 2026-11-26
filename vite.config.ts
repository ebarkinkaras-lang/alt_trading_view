import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { promisify } from 'node:util';
import type { IncomingMessage, ServerResponse } from 'http';

const execFileAsync = promisify(execFile);

const BROWSER_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

interface CacheEntry {
  status: number;
  body: string;
  expiresAt: number;
}

const yahooCache = new Map<string, CacheEntry>();

function resolveCurlBinary(): string {
  if (process.platform === 'win32') {
    return 'curl.exe';
  }
  return existsSync('/usr/bin/curl') ? '/usr/bin/curl' : 'curl';
}

async function nodeFetchGet(url: string): Promise<{ status: number; body: string }> {
  const response = await fetch(url, {
    headers: {
      'User-Agent': BROWSER_USER_AGENT,
      Accept: 'application/json,text/plain,*/*',
    },
    signal: AbortSignal.timeout(10000),
  });
  const body = await response.text();
  return { status: response.status, body };
}

async function curlGet(url: string): Promise<{ status: number; body: string }> {
  try {
    const { stdout } = await execFileAsync(
      resolveCurlBinary(),
      [
        '-sS',
        '-L',
        '--max-time',
        '10',
        '-A',
        BROWSER_USER_AGENT,
        '-w',
        '\n%{http_code}',
        url,
      ],
      { maxBuffer: 10 * 1024 * 1024, windowsHide: true }
    );

    const normalized = stdout.replace(/\r\n/g, '\n');
    const lastNl = normalized.lastIndexOf('\n');
    if (lastNl === -1) {
      return { status: 502, body: normalized };
    }
    const body = normalized.slice(0, lastNl);
    const status = parseInt(normalized.slice(lastNl + 1).trim(), 10) || 502;
    return { status, body };
  } catch {
    return nodeFetchGet(url);
  }
}

async function fetchYahooWithFailover(
  pathAndQuery: string,
  ttlMs: number
): Promise<{ status: number; body: string }> {
  const now = Date.now();
  const cached = yahooCache.get(pathAndQuery);
  if (cached && cached.expiresAt > now) {
    return { status: cached.status, body: cached.body };
  }

  const hosts = ['https://query1.finance.yahoo.com', 'https://query2.finance.yahoo.com'];
  let lastStatus = 502;
  let lastBody = JSON.stringify({ error: 'Yahoo Finance upstream unavailable' });

  for (const host of hosts) {
    try {
      const { status, body } = await curlGet(`${host}${pathAndQuery}`);
      lastStatus = status;
      lastBody = body;
      if (status >= 200 && status < 300) {
        yahooCache.set(pathAndQuery, {
          status,
          body,
          expiresAt: now + ttlMs,
        });
        return { status, body };
      }
      if (status !== 429 && status < 500) {
        break;
      }
    } catch (err) {
      lastBody = JSON.stringify({
        error: 'Yahoo Finance curl error',
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  }

  if (cached) {
    return { status: cached.status, body: cached.body };
  }

  return { status: lastStatus, body: lastBody };
}

function yahooFinanceProxyPlugin(): Plugin {
  const handleProxy = async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const rawUrl = req.url || '';
    if (!rawUrl.startsWith('/api/yahoo/')) {
      return next();
    }

    try {
      const urlObj = new URL(rawUrl, 'http://localhost');
      let pathAndQuery = '';
      let ttlMs = 5000;

      if (urlObj.pathname === '/api/yahoo/chart') {
        const symbol = urlObj.searchParams.get('symbol') || 'THYAO.IS';
        const interval = urlObj.searchParams.get('interval') || '1d';
        const range = urlObj.searchParams.get('range') || '1y';
        pathAndQuery = `/v8/finance/chart/${encodeURIComponent(
          symbol
        )}?interval=${encodeURIComponent(interval)}&range=${encodeURIComponent(range)}&includePrePost=false`;
        ttlMs = 4500;
      } else if (urlObj.pathname === '/api/yahoo/spark') {
        const symbols = urlObj.searchParams.get('symbols') || '';
        pathAndQuery = `/v8/finance/spark?symbols=${encodeURIComponent(symbols)}&range=5d&interval=1d`;
        ttlMs = 15000;
      } else if (urlObj.pathname === '/api/yahoo/search') {
        const q = urlObj.searchParams.get('q') || '';
        pathAndQuery = `/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=25&newsCount=0`;
        ttlMs = 60000;
      } else {
        res.statusCode = 404;
        res.end(JSON.stringify({ error: 'Unknown Yahoo proxy endpoint' }));
        return;
      }

      const result = await fetchYahooWithFailover(pathAndQuery, ttlMs);
      res.statusCode = result.status;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.end(result.body);
    } catch (err) {
      res.statusCode = 502;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(
        JSON.stringify({
          error: 'Yahoo Finance proxy error',
          detail: err instanceof Error ? err.message : String(err),
        })
      );
    }
  };

  return {
    name: 'yahoo-finance-proxy',
    configureServer(server) {
      server.middlewares.use(handleProxy);
    },
    configurePreviewServer(server) {
      server.middlewares.use(handleProxy);
    },
  };
}

export default defineConfig({
  plugins: [react(), yahooFinanceProxyPlugin()],
  server: {
    port: 5173,
    strictPort: false,
  },
});
