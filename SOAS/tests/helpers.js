import { createApp } from '../server.js';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export async function start(options = {}) {
  const { server, container } = createApp({ database: ':memory:', rateLimit: 10_000, uploadDir: mkdtempSync(join(tmpdir(), 'soas-up-')), ...options });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const client = () => new Client(base);
  return { base, server, container, client, stop: () => new Promise(r => server.close(r)) };
}

export class Client {
  constructor(base) { this.base = base; this.jar = {}; this.token = null; }
  #cookies() { return Object.entries(this.jar).map(([k, v]) => `${k}=${v}`).join('; '); }
  #store(res) {
    for (const line of res.headers.getSetCookie?.() ?? []) {
      const [pair] = line.split(';'); const i = pair.indexOf('=');
      const name = pair.slice(0, i), value = pair.slice(i + 1);
      if (/Max-Age=0/i.test(line)) delete this.jar[name]; else this.jar[name] = value;
    }
  }
  async get(path, headers = {}) {
    const res = await fetch(this.base + path, { redirect: 'manual', headers: { cookie: this.#cookies(), ...headers } });
    this.#store(res); return wrap(res);
  }
  async csrf() {
    const html = (await this.get('/')).text; return /name="_csrf" value="([a-f0-9]+)"/.exec(html)?.[1] ?? '';
  }
  async post(path, data = {}, { csrf = true, headers = {} } = {}) {
    const body = new URLSearchParams(data);
    if (csrf && !body.has('_csrf') && this.jar.session) body.set('_csrf', await this.csrf());
    const res = await fetch(this.base + path, { method: 'POST', redirect: 'manual', body,
      headers: { 'content-type': 'application/x-www-form-urlencoded', cookie: this.#cookies(), ...headers } });
    this.#store(res); return wrap(res);
  }
  async postMultipart(path, fields = {}, file = null) {
    const boundary = '----soastest' + Math.random().toString(16).slice(2); const parts = [];
    if (this.jar.session && !('_csrf' in fields)) fields = { ...fields, _csrf: await this.csrf() };
    for (const [k, v] of Object.entries(fields)) parts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`));
    if (file) { parts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="image"; filename="${file.name}"\r\nContent-Type: ${file.type}\r\n\r\n`)); parts.push(file.data); parts.push(Buffer.from('\r\n')); }
    parts.push(Buffer.from(`--${boundary}--\r\n`));
    const res = await fetch(this.base + path, { method: 'POST', redirect: 'manual', body: Buffer.concat(parts), headers: { 'content-type': 'multipart/form-data; boundary=' + boundary, cookie: this.#cookies() } });
    this.#store(res); return wrap(res);
  }
  async register(name, email, role, extra = {}) {
    const res = await this.post('/register', { name, email, password: 'Passw0rd!long', role, ...extra });
    if (res.status !== 303) throw new Error('register failed ' + res.status + ' ' + res.text.slice(0, 200));
    return this;
  }
  async login(email, password = 'Passw0rd!long') { return this.post('/login', { email, password }); }
  flash() { try { return JSON.parse(Buffer.from(this.jar.flash ?? '', 'base64url').toString()); } catch { return null; } }
}
const wrap = async res => ({ status: res.status, headers: res.headers, location: res.headers.get('location'), text: await res.text() });

export const inMinutes = m => new Date(Date.now() + m * 60000).toISOString().slice(0, 16);
export async function createAuction(seller, over = {}) {
  const res = await seller.post('/seller/new', { title: 'Vintage Camera', description: 'Works well.', category_id: 1, opening: '25.00', increment: '1.00', ends: inMinutes(5), ...over });
  if (res.status !== 303) throw new Error('create failed ' + res.status + ' ' + res.text.slice(0, 300));
  return Number(res.location.split('/').pop());
}
export const expire = (container, id, ms = -1000) => container.db.run('UPDATE auctions SET ends=? WHERE id=?', Date.now() + ms, id);
