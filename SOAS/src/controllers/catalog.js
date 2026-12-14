import * as v from '../views/pages.js';
import { cents } from '../core/errors.js';

export default function catalog(r, s) {
  r.get('/', ctx => {
    const q = Object.fromEntries(ctx.query);
    ctx.page('Auctions', v.catalog(s.catalog.search(q), q, s.listing.categories()));
  });
  r.get('/auctions/:id', ctx => { const d = s.catalog.detail(ctx.params.id, ctx.user); ctx.page(d.auction.title, v.detail(d, ctx.user)); });
  r.get('/auctions/:id/state', ctx => ctx.json(s.catalog.state(ctx.params.id)));
  r.post('/auctions/:id/bid', ctx => {
    ctx.need(['buyer']);
    try {
      const result = s.bidding.placeBid(ctx.user, ctx.params.id, cents(ctx.form.get('amount')));
      ctx.redirect('/auctions/' + ctx.params.id, { flash: result.extended ? 'Bid placed. The deadline was extended by 2 minutes.' : 'Bid placed. You are the highest bidder.' });
    } catch (e) {
      if (!e.status || e.status === 403 || e.status >= 500) throw e;
      const d = s.catalog.detail(ctx.params.id, ctx.user);
      ctx.pageError(d.auction.title, v.detail(d, ctx.user), e.status, e.message);
    }
  });
  r.post('/auctions/:id/watch', ctx => {
    ctx.need(['buyer']);
    const on = s.catalog.toggleWatch(ctx.user, ctx.params.id);
    ctx.redirect('/auctions/' + ctx.params.id, { flash: on ? 'Added to your watchlist.' : 'Removed from your watchlist.' });
  });
  r.post('/auctions/:id/report', ctx => { ctx.need(['buyer', 'seller']); s.listing.report(ctx.user, ctx.params.id, ctx.form.get('reason')); ctx.redirect('/auctions/' + ctx.params.id, { flash: 'Report submitted. A moderator will review it.' }); });
  r.get('/sellers/:id', ctx => { const p = s.catalog.sellerProfile(ctx.params.id); ctx.page(p.seller.name, v.sellerPage(p)); });
  r.get('/watchlist', ctx => { ctx.need(['buyer']); ctx.page('Watchlist', v.watchlist(s.catalog.watchlist(ctx.user.id))); });
  r.get('/my-bids', ctx => { ctx.need(['buyer']); ctx.page('My bids', v.myBids(s.catalog.myBids(ctx.user.id), ctx.user)); });
  // JSON endpoints
  r.get('/api/auctions', ctx => { const { rows, total, pages, page } = s.catalog.search(Object.fromEntries(ctx.query)); ctx.json({ total, pages, page, items: rows.map(a => ({ id: a.id, title: a.title, status: a.status, category: a.category, current: a.highest ?? a.opening, bids: a.bid_count, ends: a.ends })) }); });
  r.get('/api/health', ctx => ctx.json({ status: 'ok', time: Date.now() }));
  r.get('/api/notifications/unread', ctx => { ctx.need(); ctx.json({ unread: s.notifications.unread(ctx.user.id) }); });
}
