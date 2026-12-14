// HTTP entry point: security headers, static files, CSRF, sessions, routing, error handling, scheduler.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildContainer } from './src/container.js';
import { Router } from './src/core/router.js';
import { AppError } from './src/core/errors.js';
import { parseMultipart } from './src/core/uploads.js';
import { layout } from './src/views/layout.js';
import { errorPage } from './src/views/pages.js';
import auth from './src/controllers/auth.js';
import catalog from './src/controllers/catalog.js';
import seller from './src/controllers/seller.js';
import admin from './src/controllers/admin.js';

const PUBLIC = fileURLToPath(new URL('./public/', import.meta.url));
const MIME = { '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon' };

async function readForm(request) {
  const type = request.headers['content-type'] ?? '', multipart = type.startsWith('multipart/form-data');
  const limit = multipart ? 3_200_000 : 32_000;
  const chunks = []; let bytes = 0;
  for await (const chunk of request) {
    bytes += chunk.length;
    if (bytes > limit) throw new AppError(multipart ? 'The upload is too large (2 MB image limit).' : 'Form is too large.', 413);
    chunks.push(chunk);
  }
  const body = Buffer.concat(chunks);
  if (multipart) return parseMultipart(body, type);
  return { fields: new URLSearchParams(body.toString()), files: {} };
}

export function createApp({ database = 'soas.sqlite', secure = false, config = {}, rateLimit = 60, adminPassword, uploadDir } = {}) {
  const container = buildContainer({ database, config, adminPassword, uploadDir });
  const s = container.services;
  const router = new Router();
  [auth, catalog, seller, admin].forEach(register => register(router, s));
  const hits = new Map();

  const server = createServer(async (request, response) => {
    const cookies = Object.fromEntries((request.headers.cookie ?? '').split(/; */).filter(Boolean).map(c => { const i = c.indexOf('='); return [c.slice(0, i), c.slice(i + 1)]; }));
    const setCookies = [];
    const token = /^[a-f0-9]{64}$/.test(cookies.session ?? '') ? cookies.session : '';
    let user = null, flashIn = null;
    try { flashIn = cookies.flash ? JSON.parse(Buffer.from(cookies.flash, 'base64url').toString()) : null; } catch { /* ignore */ }
    const cookie = (name, value, age, http = true) => `${name}=${value}; Path=/; ${http ? 'HttpOnly; ' : ''}SameSite=Lax${secure ? '; Secure' : ''}; Max-Age=${age}`;
    response.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' https: data:; style-src 'self'; script-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'same-origin');
    response.setHeader('Cache-Control', 'no-store');
    const send = (status, body, type = 'text/html; charset=utf-8', extra = {}) => {
      if (setCookies.length) response.setHeader('Set-Cookie', setCookies);
      response.writeHead(status, { 'Content-Type': type, ...extra }); response.end(body);
    };
    const render = (title, body, status = 200, flash = null) => {
      const f = flash ?? flashIn;
      if (flashIn && !flash) setCookies.push(cookie('flash', '', 0));
      send(status, layout({ title, body, user, flash: f, unread: user ? s.notifications.unread(user.id) : 0, path: new URL(request.url, 'http://x').pathname }));
    };
    const ctx = {
      container, token, get user() { return user; }, query: new URLSearchParams(), form: new URLSearchParams(), files: {}, params: {},
      sessionCookie: value => { setCookies.push(cookie('session', value, value ? 86400 : 0)); return value; },
      page: (title, body, status = 200) => render(title, body, status),
      pageError: (title, body, status, message) => render(title, body, status, { type: 'error', message }),
      json: (data, status = 200) => send(status, JSON.stringify(data), 'application/json'),
      redirect: (location, { flash, type = 'ok' } = {}) => {
        if (flash) setCookies.push(cookie('flash', Buffer.from(JSON.stringify({ type, message: flash })).toString('base64url'), 30));
        if (setCookies.length) response.setHeader('Set-Cookie', setCookies);
        response.writeHead(303, { Location: location }).end();
      },
      fail: (message, status) => { throw new AppError(message, status); },
      need(roles) {
        if (!user) throw Object.assign(new AppError('Please sign in to continue.', 401), { login: true });
        if (roles && !roles.includes(user.role)) throw new AppError('You do not have permission to do that.', 403);
      }
    };
    try {
      const url = new URL(request.url, 'http://localhost'), path = url.pathname, method = request.method;
      if (method === 'GET' && !router.match('GET', path)) {
        const up = path.startsWith('/uploads/'), root = up ? normalize(container.images.dir + '/') : PUBLIC;
        const file = normalize(up ? join(root, path.slice(9)) : join(PUBLIC, path === '/' ? 'index' : path));
        if (file.startsWith(root) && MIME[extname(file)]) {
          try { return send(200, await readFile(file), MIME[extname(file)], { 'Cache-Control': 'public, max-age=300' }); } catch { /* fall through to 404 */ }
        }
      }
      if (method !== 'GET' && method !== 'POST') throw new AppError('Method not allowed.', 405);
      const found = router.match(method, path);
      if (!found) throw new AppError(router.knows(path) ? 'Method not allowed.' : 'Page not found.', router.knows(path) ? 405 : 404);
      if (method === 'POST') {
        const origin = request.headers.origin, expected = (secure ? 'https://' : 'http://') + request.headers.host;
        let originOk = true;
        if (origin) { try { originOk = new URL(origin).origin === expected; } catch { originOk = false; } }
        if (request.headers['sec-fetch-site'] === 'cross-site' || !originOk) throw new AppError('Invalid request origin.', 403);
        const ctype = request.headers['content-type'] ?? '';
        if (!(ctype.startsWith('application/x-www-form-urlencoded') || (ctype.startsWith('multipart/form-data') && /^\/seller\/(new|\d+\/edit)$/.test(path)))) throw new AppError('Unsupported form format.', 415);
        const ip = request.socket.remoteAddress, minute = Math.floor(Date.now() / 60000), key = ip + ':' + minute;
        if (/^\/(login|register)$/.test(path)) {
          hits.set(key, (hits.get(key) ?? 0) + 1);
          for (const k of hits.keys()) if (!k.endsWith(':' + minute)) hits.delete(k);
          if (hits.get(key) > rateLimit) throw new AppError('Too many requests. Please wait a minute.', 429);
        }
      }
      user = token ? container.users.bySession(token) : null;
      s.closing.finalize();
      ctx.query = url.searchParams; ctx.params = found.params;
      if (method === 'POST') {
        const parsed = await readForm(request); ctx.form = parsed.fields; ctx.files = parsed.files;
        if (user && ctx.form.get('_csrf') !== user.csrf) throw new AppError('Your session token is invalid. Reload the page and try again.', 403);
      }
      found.handler(ctx);
    } catch (error) {
      if (!error.status) console.error(error);
      const status = error.status ?? 500;
      if (response.headersSent) return response.end();
      if (error.login) return ctx.redirect('/login', { flash: error.message, type: 'error' });
      const message = error.status ? error.message : 'The request could not be completed.';
      if (request.url.startsWith('/api/')) return ctx.json({ error: message }, status);
      setCookies.push(cookie('flash', '', 0));
      send(status, layout({ title: 'Error', body: errorPage(message, status), user, flash: { type: 'error', message } }));
    }
  });
  // Check once per second for auctions that are ready to close.
  const timer = setInterval(() => { try { s.closing.finalize(); } catch (e) { console.error(e); } }, 1000).unref();
  server.on('close', () => { clearInterval(timer); container.close(); });
  return { server, container };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT ?? 3000);
  const { server } = createApp({ database: process.env.SOAS_DB ?? 'soas.sqlite', secure: process.env.SOAS_HTTPS === '1' });
  server.listen(port, '0.0.0.0', () => console.log('SOAS listening at http://0.0.0.0:' + port));
}
