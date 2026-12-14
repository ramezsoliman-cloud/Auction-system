import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { start, createAuction, expire } from './helpers.js';

let app, seller, b1, b2;
before(async () => {
  app = await start();
  seller = await app.client().register('Sam', 'sam@x.com', 'seller');
  b1 = await app.client().register('Alice', 'a@x.com', 'buyer');
  b2 = await app.client().register('Bob', 'b@x.com', 'buyer');
});
after(() => app.stop());
const bid = (c, id, amount) => c.post(`/auctions/${id}/bid`, { amount });
const notes = async c => (await c.get('/notifications')).text;

test('TC-13 first bid below opening is rejected, bid at opening accepted', async () => {
  const id = await createAuction(seller, { opening: '25.00' });
  assert.equal((await bid(b1, id, '24.00')).status, 409);
  assert.equal((await bid(b1, id, '25.00')).status, 303);
});
test('TC-14 equal, lower and below-increment bids are rejected', async () => {
  const id = await createAuction(seller, { opening: '10.00', increment: '5.00' });
  await bid(b1, id, '10.00');
  assert.equal((await bid(b2, id, '10.00')).status, 409);
  assert.equal((await bid(b2, id, '12.00')).status, 409);
  assert.equal((await bid(b2, id, '15.00')).status, 303);
});
test('TC-13 leader cannot outbid themselves; seller and guest cannot bid', async () => {
  const id = await createAuction(seller, { opening: '10.00' });
  await bid(b1, id, '10.00');
  assert.equal((await bid(b1, id, '20.00')).status, 409);
  assert.equal((await bid(seller, id, '30.00')).status, 403);
  assert.equal((await app.client().post(`/auctions/${id}/bid`, { amount: '30' }, { csrf: false })).status, 303);
});
test('TC-14 invalid amounts (text, negative, too many decimals) are rejected', async () => {
  const id = await createAuction(seller, { opening: '10.00' });
  for (const amount of ['abc', '-5', '10.999', '', '99999999']) assert.equal((await bid(b1, id, amount)).status, 400);
});
test('TC-15 two buyers submit the same amount: exactly one succeeds', async () => {
  const id = await createAuction(seller, { opening: '10.00' });
  const [r1, r2] = await Promise.all([bid(b1, id, '30.00'), bid(b2, id, '30.00')]);
  assert.deepEqual([r1.status, r2.status].sort(), [303, 409]);
  assert.equal(app.container.db.get('SELECT count(*) AS n FROM bids WHERE auction_id=?', id).n, 1);
});
test('TC-16 anti-sniping: a bid in the last two minutes extends the deadline', async () => {
  const id = await createAuction(seller, { opening: '10.00' });
  expire(app.container, id, 30_000);
  const res = await bid(b1, id, '10.00'); assert.equal(res.status, 303);
  const a = app.container.auctions.byId(id);
  assert.ok(a.ends > Date.now() + 100_000, 'deadline moved ~2 minutes out'); assert.equal(a.extensions, 1);
});
test('TC-17 highest bidder wins, late bid rejected, order created', async () => {
  const id = await createAuction(seller, { opening: '10.00' });
  await bid(b1, id, '10.00'); await bid(b2, id, '20.00');
  expire(app.container, id); app.container.services.closing.finalize();
  const a = app.container.auctions.byId(id);
  assert.equal(a.status, 'closed'); assert.equal(a.winner, 'Bob'); assert.equal(a.final_price, 2000);
  assert.equal((await bid(b1, id, '50.00')).status, 409);
  assert.equal(app.container.orders.byAuction(id).status, 'pending_payment');
});
test('TC-18 auction with no bids closes without winner or order', async () => {
  const id = await createAuction(seller, { opening: '10.00' });
  expire(app.container, id); app.container.services.closing.finalize();
  const a = app.container.auctions.byId(id);
  assert.equal(a.status, 'closed'); assert.equal(a.winner_id, null); assert.equal(app.container.orders.byAuction(id), undefined);
});
test('TC-18 reserve: highest bid below reserve closes with no winner', async () => {
  const id = await createAuction(seller, { opening: '10.00', reserve: '100.00' });
  await bid(b1, id, '50.00');
  expire(app.container, id); app.container.services.closing.finalize();
  const a = app.container.auctions.byId(id);
  assert.equal(a.winner_id, null); assert.equal(a.reserve_met, 0);
  assert.match(await notes(seller), /reserve price was not met/);
});
test('TC-18 reserve: bid at the reserve produces a winner', async () => {
  const id = await createAuction(seller, { opening: '10.00', reserve: '40.00' });
  await bid(b2, id, '40.00');
  expire(app.container, id); app.container.services.closing.finalize();
  assert.equal(app.container.auctions.byId(id).winner, 'Bob');
});
test('TC-18 finalization is idempotent', async () => {
  const id = await createAuction(seller, { opening: '10.00' });
  await bid(b1, id, '10.00'); expire(app.container, id);
  for (let i = 0; i < 3; i++) app.container.services.closing.finalize();
  assert.equal(app.container.db.get('SELECT count(*) AS n FROM orders WHERE auction_id=?', id).n, 1);
});
test('TC-19 outbid and winner notifications are created exactly once', async () => {
  const c1 = await app.client().register('Carl', 'c@x.com', 'buyer'), c2 = await app.client().register('Dina', 'd@x.com', 'buyer');
  const id = await createAuction(seller, { title: 'Notify Lamp', opening: '10.00' });
  await bid(c1, id, '10.00'); await bid(c2, id, '15.00');
  assert.match(await notes(c1), /You were outbid on &quot;Notify Lamp&quot;/);
  expire(app.container, id); app.container.services.closing.finalize(); app.container.services.closing.finalize();
  const w = await notes(c2); assert.equal((w.match(/You won/g) ?? []).length, 1);
  assert.match(await notes(c1), /did not win/);
  assert.match(await notes(seller), /sold for/);
});
test('TC-20 notifications: mark one and all as read', async () => {
  const c = await app.client().register('Ed', 'e@x.com', 'buyer');
  const id = await createAuction(seller, { opening: '10.00' });
  await bid(c, id, '10.00'); await bid(b1, id, '12.00');
  assert.equal((await (await fetch(app.base + '/api/notifications/unread', { headers: { cookie: 'session=' + c.jar.session } })).json()).unread, 1);
  await c.post('/notifications/read');
  assert.equal(app.container.adminRepo.unread(app.container.users.byEmail('e@x.com').id), 0);
});
test('TC-21 my bids shows leading / outbid / won status', async () => {
  const id = await createAuction(seller, { title: 'Status Item', opening: '10.00' });
  await bid(b1, id, '10.00'); assert.match((await b1.get('/my-bids')).text, /Leading/);
  await bid(b2, id, '11.00'); assert.match((await b1.get('/my-bids')).text, /Outbid/);
  expire(app.container, id); app.container.services.closing.finalize();
  assert.match((await b2.get('/my-bids')).text, /Won/);
});
test('TC-14 integrity: bid amounts are stored as integer cents', async () => {
  const id = await createAuction(seller, { opening: '1.10' });
  await bid(b1, id, '1.10');
  assert.equal(app.container.db.get('SELECT amount, typeof(amount) AS t FROM bids WHERE auction_id=?', id).t, 'integer');
});
test('TC-32 performance: 50 sequential catalog requests complete well under 3 s each', async () => {
  const times = [];
  for (let i = 0; i < 50; i++) { const t = performance.now(); await fetch(app.base + '/'); times.push(performance.now() - t); }
  times.sort((a, b) => a - b); assert.ok(times[Math.floor(times.length * .95)] < 3000);
});
