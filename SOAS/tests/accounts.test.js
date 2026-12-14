import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { start, Client } from './helpers.js';

let app; before(async () => { app = await start(); }); after(() => app.stop());

test('TC-01 register a buyer starts a session and stores a salted hash', async () => {
  const c = app.client(); await c.register('Buyer One', 'b1@x.com', 'buyer');
  assert.ok(c.jar.session);
  const row = app.container.db.get('SELECT password FROM users WHERE email=?', 'b1@x.com');
  assert.match(row.password, /^[a-f0-9]{32}:[a-f0-9]{128}$/);
});
test('TC-01 duplicate email is rejected with 409 and a generic message', async () => {
  const res = await app.client().post('/register', { name: 'Dup', email: 'B1@x.com', password: 'Passw0rd!long', role: 'buyer' });
  assert.equal(res.status, 409);
});
test('TC-01 weak password, bad email and admin role are rejected', async () => {
  const c = app.client();
  assert.equal((await c.post('/register', { name: 'A', email: 'a@x.com', password: 'short', role: 'buyer' })).status, 400);
  assert.equal((await c.post('/register', { name: 'A', email: 'a@x.com', password: 'onlyletterslong', role: 'buyer' })).status, 400);
  assert.equal((await c.post('/register', { name: 'A', email: 'not-an-email', password: 'Passw0rd!long', role: 'buyer' })).status, 400);
  assert.equal((await c.post('/register', { name: 'A', email: 'adm@x.com', password: 'Passw0rd!long', role: 'admin' })).status, 400);
});
test('TC-02 login with correct password, logout revokes access', async () => {
  const c = app.client(); const res = await c.login('b1@x.com');
  assert.equal(res.status, 303); assert.ok(c.jar.session);
  assert.equal((await c.get('/notifications')).status, 200);
  await c.post('/logout'); assert.equal((await c.get('/notifications')).status, 303);
});
test('TC-02 wrong password returns 401 and leaves user signed out', async () => {
  const c = app.client(); const res = await c.login('b1@x.com', 'wrong-password1');
  assert.equal(res.status, 401); assert.equal(c.jar.session, undefined);
});
test('TC-02 unknown email returns the same 401 as a wrong password', async () => {
  assert.equal((await app.client().login('ghost@x.com')).status, 401);
});
test('TC-03 account locks after five failed attempts', async () => {
  await app.client().register('Lock', 'lock@x.com', 'buyer');
  const c = app.client();
  for (let i = 0; i < 5; i++) await c.login('lock@x.com', 'bad-password1');
  const res = await c.login('lock@x.com'); assert.equal(res.status, 423);
});
test('TC-04 profile update persists and password change signs out other sessions', async () => {
  const a = app.client(), b = app.client(); await a.register('Pat', 'pat@x.com', 'buyer'); await b.login('pat@x.com');
  await a.post('/profile', { name: 'Patricia', phone: '+20 100 123 4567', bio: 'Collector' });
  assert.match((await a.get('/profile')).text, /Patricia/);
  const res = await a.post('/profile/password', { current: 'Passw0rd!long', next: 'N3wPassword!!' });
  assert.equal(res.status, 303);
  assert.equal((await b.get('/notifications')).status, 303, 'other session revoked');
  assert.equal((await app.client().login('pat@x.com', 'N3wPassword!!')).status, 303);
});
test('TC-04 wrong current password is refused', async () => {
  const c = app.client(); await c.register('Quin', 'quin@x.com', 'buyer');
  assert.equal((await c.post('/profile/password', { current: 'nope', next: 'N3wPassword!!' })).status, 401);
});
test('TC-30 POST without CSRF token or from another origin is refused', async () => {
  const c = app.client(); await c.register('Sec', 'sec@x.com', 'buyer');
  assert.equal((await c.post('/profile', { name: 'X' }, { csrf: false })).status, 403);
  assert.equal((await c.post('/profile', { name: 'X' }, { headers: { origin: 'http://evil.example' } })).status, 403);
});
test('TC-30 response carries CSP and nosniff; cookie is HttpOnly', async () => {
  const res = await fetch(app.base + '/login');
  assert.match(res.headers.get('content-security-policy'), /default-src 'self'/);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  const c = await fetch(app.base + '/register', { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ name: 'H', email: 'h@x.com', password: 'Passw0rd!long', role: 'buyer' }) });
  assert.match(c.headers.getSetCookie().find(x => x.startsWith('session=')), /HttpOnly/);
});
test('TC-30 a malformed Origin header is refused without a server error', async () => {
  const res = await app.client().post('/login', { email: 'b1@x.com', password: 'Passw0rd!long' }, { headers: { origin: 'null' } });
  assert.equal(res.status, 403);
});
