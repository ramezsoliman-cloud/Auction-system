import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { start, createAuction, inMinutes } from './helpers.js';

let app, seller, buyer, other;
before(async () => {
  app = await start();
  seller = await app.client().register('Sam Seller', 'sam@x.com', 'seller');
  buyer = await app.client().register('Bea Buyer', 'bea@x.com', 'buyer');
  other = await app.client().register('Olly Seller', 'olly@x.com', 'seller');
});
after(() => app.stop());

test('TC-09 seller publishes a listing and it appears in the catalog', async () => {
  const id = await createAuction(seller, { title: 'Retro Radio', description: 'Walnut cabinet radio' });
  assert.match((await buyer.get('/auctions/' + id)).text, /Retro Radio/);
  assert.match((await buyer.get('/')).text, /Retro Radio/);
});
test('TC-09 buyers and guests cannot open the seller area', async () => {
  assert.equal((await buyer.get('/seller/new')).status, 403);
  assert.equal((await app.client().get('/seller')).status, 303);
});
test('TC-09 validation: missing fields, past deadline, reserve below opening, bad image URL', async () => {
  const bad = o => seller.post('/seller/new', { title: 'T', description: 'D', category_id: 1, opening: '10', increment: '1', ends: inMinutes(10), ...o });
  assert.equal((await bad({ title: '' })).status, 400);
  assert.equal((await bad({ opening: '0' })).status, 400);
  assert.equal((await bad({ ends: inMinutes(-5) })).status, 400);
  assert.equal((await bad({ ends: inMinutes(60 * 24 * 40) })).status, 400);
  assert.equal((await bad({ reserve: '5' })).status, 400);
  assert.equal((await bad({ image_url: 'javascript:alert(1)' })).status, 400);
  assert.equal((await bad({ category_id: 999 })).status, 400);
});
test('TC-11 only the owner may edit; descriptive edit persists', async () => {
  const id = await createAuction(seller, { title: 'Editable' });
  assert.equal((await other.post(`/seller/${id}/edit`, { title: 'Hack', description: 'x', category_id: 1 })).status, 404);
  assert.equal((await seller.post(`/seller/${id}/edit`, { title: 'Editable v2', description: 'new text', category_id: 2 })).status, 303);
  assert.match((await seller.get('/auctions/' + id)).text, /Editable v2/);
});
test('TC-11/TC-12 listing: with bids only the description can change; cancel is blocked', async () => {
  const id = await createAuction(seller, { title: 'Locked Item' });
  await buyer.post(`/auctions/${id}/bid`, { amount: '25.00' });
  await seller.post(`/seller/${id}/edit`, { title: 'Renamed', description: 'only this changes', category_id: 1 });
  const page = (await seller.get('/auctions/' + id)).text;
  assert.match(page, /Locked Item/); assert.match(page, /only this changes/); assert.doesNotMatch(page, /Renamed/);
  assert.equal((await seller.post(`/seller/${id}/cancel`)).status, 409);
});
test('TC-12 listing: seller cancels a listing without bids', async () => {
  const id = await createAuction(seller, { title: 'To Cancel' });
  assert.equal((await seller.post(`/seller/${id}/cancel`)).status, 303);
  assert.match((await buyer.get('/auctions/' + id)).text, /cancelled/i);
  const j = await (await fetch(app.base + '/api/auctions?q=To+Cancel&status=all')).json(); assert.equal(j.total, 0);
});
test('TC-05 search by title/description, category filter and empty state', async () => {
  await createAuction(seller, { title: 'Blue Guitar', description: 'six strings', category_id: 4 });
  assert.match((await buyer.get('/?q=guitar')).text, /Blue Guitar/);
  assert.match((await buyer.get('/?q=STRINGS')).text, /Blue Guitar/);
  assert.match((await buyer.get('/?category=4')).text, /Blue Guitar/);
  assert.doesNotMatch((await buyer.get('/?category=7')).text, /Blue Guitar/);
  assert.match((await buyer.get('/?q=zzzznothing')).text, /No auctions match/);
});
test('TC-05 catalog: sort by price and pagination', async () => {
  for (let i = 0; i < 10; i++) await createAuction(seller, { title: 'Bulk ' + i, opening: String(100 + i) });
  const json = await (await fetch(app.base + '/api/auctions?q=Bulk&sort=price_high&page=1')).json();
  assert.equal(json.total, 10); assert.equal(json.pages, 2); assert.equal(json.items[0].title, 'Bulk 9');
  const p2 = await (await fetch(app.base + '/api/auctions?q=Bulk&sort=price_high&page=2')).json();
  assert.equal(p2.items.length, 1);
});
test('TC-07 watchlist: buyer can watch and unwatch', async () => {
  const id = await createAuction(seller, { title: 'Watch Me' });
  await buyer.post(`/auctions/${id}/watch`); assert.match((await buyer.get('/watchlist')).text, /Watch Me/);
  await buyer.post(`/auctions/${id}/watch`); assert.doesNotMatch((await buyer.get('/watchlist')).text, /Watch Me/);
});
test('TC-30 user text is HTML-escaped (stored XSS)', async () => {
  const id = await createAuction(seller, { title: '<script>alert(1)</script>', description: '<img src=x onerror=alert(1)>' });
  const html = (await buyer.get('/auctions/' + id)).text;
  assert.doesNotMatch(html, /<script>alert\(1\)/); assert.doesNotMatch(html, /<img src=x/);
});
test('TC-08 reports: user may report once; owner may not', async () => {
  const id = await createAuction(seller, { title: 'Dodgy Item' });
  assert.equal((await buyer.post(`/auctions/${id}/report`, { reason: 'Looks like a counterfeit product' })).status, 303);
  assert.equal((await buyer.post(`/auctions/${id}/report`, { reason: 'Looks like a counterfeit product' })).status, 409);
  assert.equal((await seller.post(`/auctions/${id}/report`, { reason: 'I report my own listing' })).status, 403);
  assert.equal((await buyer.post(`/auctions/${id}/report`, { reason: 'short' })).status, 400);
});

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const form = o => ({ title: 'Photo Item', description: 'With a real photo', category_id: 1, opening: '10.00', increment: '1.00', ends: inMinutes(10), ...o });
test('TC-10 seller uploads a photo: it is stored, shown on the auction and served as an image', async () => {
  const res = await seller.postMultipart('/seller/new', form({}), { name: 'item.png', type: 'image/png', data: PNG });
  assert.equal(res.status, 303);
  const html = (await buyer.get(res.location)).text; const url = /src="(\/uploads\/[a-f0-9]+\.png)"/.exec(html)?.[1];
  assert.ok(url, 'uploaded image is referenced on the page');
  const img = await fetch(app.base + url); assert.equal(img.status, 200); assert.equal(img.headers.get('content-type'), 'image/png');
});
test('TC-10 uploads are validated by file signature and size', async () => {
  const fake = await seller.postMultipart('/seller/new', form({}), { name: 'evil.png', type: 'image/png', data: Buffer.from('<script>alert(1)</script>') });
  assert.equal(fake.status, 400);
  const big = await seller.postMultipart('/seller/new', form({}), { name: 'big.png', type: 'image/png', data: Buffer.concat([PNG, Buffer.alloc(2.2 * 1024 * 1024)]) });
  assert.equal(big.status, 400);
  const noFile = await seller.postMultipart('/seller/new', form({ title: 'No Photo' }));
  assert.equal(noFile.status, 303);
});
test('TC-10 a new photo replaces the old one when editing', async () => {
  const res = await seller.postMultipart('/seller/new', form({ title: 'Edit Photo' }), { name: 'a.png', type: 'image/png', data: PNG });
  const id = res.location.split('/').pop();
  const ed = await seller.postMultipart(`/seller/${id}/edit`, { title: 'Edit Photo', description: 'changed', category_id: 1 }, { name: 'b.png', type: 'image/png', data: PNG });
  assert.equal(ed.status, 303);
  const keep = await seller.postMultipart(`/seller/${id}/edit`, { title: 'Edit Photo', description: 'changed again', category_id: 1 });
  assert.equal(keep.status, 303); assert.match((await buyer.get('/auctions/' + id)).text, /\/uploads\//);
});
