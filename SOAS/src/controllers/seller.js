import * as v from '../views/pages.js';
import { cents } from '../core/errors.js';

export default function seller(r, s) {
  r.get('/seller', ctx => { ctx.need(['seller']); ctx.page('My auctions', v.dashboard(s.listing.mine(ctx.user.id), ctx.user)); });
  r.get('/seller/new', ctx => { ctx.need(['seller']); ctx.page('Create auction', v.listingForm(null, s.listing.categories(), ctx.user, 'new')); });
  r.post('/seller/new', ctx => {
    ctx.need(['seller']);
    try {
      const id = s.listing.create(ctx.user, Object.fromEntries(ctx.form), Date.now(), ctx.files.image);
      ctx.redirect('/auctions/' + id, { flash: 'Auction published.' });
    } catch (e) {
      if (!e.status || e.status >= 500 || e.status === 403) throw e;
      const f = Object.fromEntries(ctx.form);
      ctx.pageError('Create auction', v.listingForm({ ...f, category_id: Number(f.category_id) }, s.listing.categories(), ctx.user, 'new'), e.status, e.message);
    }
  });
  r.get('/seller/:id/edit', ctx => {
    ctx.need(['seller']);
    const a = s.catalog.detail(ctx.params.id, ctx.user).auction;
    if (a.seller_id !== ctx.user.id || a.status !== 'open') ctx.fail('Editable listing unavailable.', 404);
    ctx.page('Edit auction', v.listingForm(a, s.listing.categories(), ctx.user, 'edit'));
  });
  r.post('/seller/:id/edit', ctx => { ctx.need(['seller']); s.listing.edit(ctx.user, ctx.params.id, Object.fromEntries(ctx.form), ctx.files.image); ctx.redirect('/auctions/' + ctx.params.id, { flash: 'Auction updated.' }); });
  r.post('/seller/:id/cancel', ctx => { ctx.need(['seller']); s.listing.cancel(ctx.user, ctx.params.id); ctx.redirect('/seller', { flash: 'Auction cancelled.' }); });
  // Orders (buyer and seller views share the route)
  r.get('/orders', ctx => { ctx.need(['buyer', 'seller']); const rows = ctx.user.role === 'buyer' ? s.orders.forBuyer(ctx.user.id) : s.orders.forSeller(ctx.user.id); ctx.page('Orders', v.orders(rows, ctx.user)); });
  r.post('/orders/:id/pay', ctx => { ctx.need(['buyer']); s.orders.pay(ctx.user, ctx.params.id); ctx.redirect('/orders', { flash: 'Payment completed.' }); });
  r.post('/orders/:id/ship', ctx => { ctx.need(['seller']); s.orders.ship(ctx.user, ctx.params.id); ctx.redirect('/orders', { flash: 'Order marked as shipped.' }); });
  r.post('/orders/:id/confirm', ctx => { ctx.need(['buyer']); s.orders.confirm(ctx.user, ctx.params.id); ctx.redirect('/orders', { flash: 'Receipt confirmed. You can now review the seller.' }); });
  r.post('/orders/:id/review', ctx => { ctx.need(['buyer']); s.orders.review(ctx.user, ctx.params.id, ctx.form.get('rating'), ctx.form.get('comment')); ctx.redirect('/orders', { flash: 'Thanks for your review.' }); });
}
