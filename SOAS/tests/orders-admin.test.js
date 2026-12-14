import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { start, createAuction, expire } from './helpers.js';

let app, seller, buyer, admin;
before(async () => {
  app = await start();
  seller = await app.client().register('Sam', 'sam@x.com', 'seller');
  buyer = await app.client().register('Bea', 'bea@x.com', 'buyer');
  admin = app.client(); await admin.login('admin@soas.local', 'Admin@12345!');
});
after(() => app.stop());
const won = async (title = 'Prize', price = '50.00') => {
  const id = await createAuction(seller, { title, opening: '10.00' });
  await buyer.post(`/auctions/${id}/bid`, { amount: price });
  expire(app.container, id); app.container.services.closing.finalize();
  return app.container.orders.byAuction(id);
};
const balance = email => app.container.users.byEmail(email).balance;

test('TC-22 wallet top-up adds demo funds; invalid amounts rejected', async () => {
  assert.equal((await buyer.post('/wallet/topup', { amount: '200.00' })).status, 303);
  assert.equal(balance('bea@x.com'), 20000);
  assert.equal((await buyer.post('/wallet/topup', { amount: '9999' })).status, 400);
  assert.equal((await buyer.post('/wallet/topup', { amount: '-1' })).status, 400);
});
test('TC-22 winner pays: balances move, 5% fee recorded, status paid', async () => {
  const o = await won(); const before = balance('bea@x.com');
  assert.equal((await buyer.post(`/orders/${o.id}/pay`)).status, 303);
  assert.equal(balance('bea@x.com'), before - 5000);
  assert.equal(balance('sam@x.com'), 4750);
  const row = app.container.orders.byId(o.id); assert.equal(row.status, 'paid'); assert.equal(row.fee, 250);
});
test('TC-22 paying twice or with insufficient funds is refused', async () => {
  const o = await won('Big Prize', '900.00');
  assert.equal((await buyer.post(`/orders/${o.id}/pay`)).status, 402);
  assert.equal((await seller.post(`/orders/${o.id}/pay`)).status, 403);
  await buyer.post('/wallet/topup', { amount: '1000' });
  assert.equal((await buyer.post(`/orders/${o.id}/pay`)).status, 303);
  assert.equal((await buyer.post(`/orders/${o.id}/pay`)).status, 409);
});
test('TC-23 shipping and receipt follow the correct order and actors', async () => {
  const o = await won('Ship Me'); await buyer.post(`/orders/${o.id}/pay`);
  assert.equal((await buyer.post(`/orders/${o.id}/ship`)).status, 403);
  assert.equal((await buyer.post(`/orders/${o.id}/confirm`)).status, 409);
  assert.equal((await seller.post(`/orders/${o.id}/ship`)).status, 303);
  assert.match((await buyer.get('/notifications')).text, /has been shipped/);
  assert.equal((await buyer.post(`/orders/${o.id}/confirm`)).status, 303);
  assert.equal(app.container.orders.byId(o.id).status, 'completed');
});
test('TC-25 review only after completion, once, rating 1-5; seller rating updates', async () => {
  const o = await won('Review Me'); await buyer.post(`/orders/${o.id}/pay`);
  assert.equal((await buyer.post(`/orders/${o.id}/review`, { rating: '5', comment: 'x' })).status, 409);
  await seller.post(`/orders/${o.id}/ship`); await buyer.post(`/orders/${o.id}/confirm`);
  assert.equal((await buyer.post(`/orders/${o.id}/review`, { rating: '9', comment: '' })).status, 400);
  assert.equal((await buyer.post(`/orders/${o.id}/review`, { rating: '4', comment: 'Great seller' })).status, 303);
  assert.equal((await buyer.post(`/orders/${o.id}/review`, { rating: '5', comment: 'again' })).status, 409);
  const page = (await buyer.get('/sellers/' + app.container.users.byEmail('sam@x.com').id)).text;
  assert.match(page, /Great seller/);
});
test('TC-24 orders expire when unpaid after 72 hours', async () => {
  const o = await won('Unpaid');
  app.container.db.run('UPDATE orders SET created=? WHERE id=?', Date.now() - 73 * 3600_000, o.id);
  app.container.services.closing.finalize();
  assert.equal(app.container.orders.byId(o.id).status, 'expired');
});
test('TC-26 admin pages are forbidden for non-admins and guests', async () => {
  assert.equal((await buyer.get('/admin')).status, 403);
  assert.equal((await seller.post('/admin/users/1/suspend')).status, 403);
  assert.equal((await app.client().get('/admin/users')).status, 303);
});
test('TC-26 admin dashboard shows platform statistics', async () => {
  const html = (await admin.get('/admin')).text;
  assert.match(html, /Administration dashboard/); assert.match(html, /Sales volume/);
});
test('TC-27 admin suspends a user: sessions revoked, login blocked, then reactivates', async () => {
  const v = await app.client().register('Vic', 'vic@x.com', 'buyer'); const id = app.container.users.byEmail('vic@x.com').id;
  assert.equal((await admin.post(`/admin/users/${id}/suspend`)).status, 303);
  assert.equal((await v.get('/notifications')).status, 303);
  assert.equal((await app.client().login('vic@x.com')).status, 403);
  await admin.post(`/admin/users/${id}/reactivate`);
  assert.equal((await app.client().login('vic@x.com')).status, 303);
});
test('TC-27 admin cannot suspend another administrator', async () => {
  const id = app.container.users.byEmail('admin@soas.local').id;
  assert.equal((await admin.post(`/admin/users/${id}/suspend`)).status, 403);
});
test('TC-28 report workflow: remove listing cancels it and notifies bidders and reporter', async () => {
  const id = await createAuction(seller, { title: 'Fake Watch', opening: '10.00' });
  await buyer.post(`/auctions/${id}/bid`, { amount: '10.00' });
  await buyer.post(`/auctions/${id}/report`, { reason: 'This is clearly a counterfeit' });
  const rid = app.container.adminRepo.reports('open')[0].id;
  assert.equal((await admin.post(`/admin/reports/${rid}/remove`)).status, 303);
  assert.equal(app.container.auctions.byId(id).status, 'cancelled');
  const n = (await buyer.get('/notifications')).text;
  assert.match(n, /was cancelled/); assert.match(n, /listing you reported was removed/);
});
test('TC-28 report dismissal leaves the listing open', async () => {
  const id = await createAuction(seller, { title: 'Fine Item' });
  await buyer.post(`/auctions/${id}/report`, { reason: 'I just dislike this item' });
  const rid = app.container.adminRepo.reports('open')[0].id;
  await admin.post(`/admin/reports/${rid}/dismiss`);
  assert.equal(app.container.auctions.byId(id).status, 'open');
});
test('TC-29 admin category management: add, duplicate refused, rename', async () => {
  assert.equal((await admin.post('/admin/categories', { name: 'Toys' })).status, 303);
  assert.equal((await admin.post('/admin/categories', { name: 'Toys' })).status, 409);
  const cat = app.container.auctions.categories().find(c => c.name === 'Toys');
  assert.equal((await admin.post(`/admin/categories/${cat.id}/rename`, { name: 'Toys & Games' })).status, 303);
  assert.ok(app.container.auctions.categories().some(c => c.name === 'Toys & Games'));
});
test('TC-29 audit log records sensitive actions', async () => {
  const html = (await admin.get('/admin/audit')).text;
  assert.match(html, /user\.suspended/); assert.match(html, /auction\.removed/); assert.match(html, /order\.paid/);
});
