import { fail, clean } from '../core/errors.js';
export function catalogService({ auctions, orders, users }) {
  return {
    search(query) {
      const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
      return { ...auctions.search({
        q: clean(query.q, 120), category: Number(query.category) || 0,
        status: ['open', 'closed', 'all'].includes(query.status) ? query.status : 'open',
        sort: query.sort ?? 'ending', page }), page };
    },
    detail(id, user) {
      const auction = auctions.byId(id);
      if (!auction) fail('Auction unavailable.', 404);
      const order = auction.status === 'closed' ? orders.byAuction(id) : null;
      return {
        auction, bids: auctions.bids(id), order,
        watching: user ? auctions.isWatching(user.id, id) : false,
        sellerRating: users.sellerRating(auction.seller_id),
        categories: auctions.categories()
      };
    },
    toggleWatch(user, id) {
      const a = auctions.byId(id);
      if (!a || a.status === 'cancelled') fail('Auction unavailable.', 404);
      if (auctions.isWatching(user.id, id)) { auctions.unwatch(user.id, id); return false; }
      auctions.watch(user.id, id); return true;
    },
    watchlist: user => auctions.watchlist(user),
    myBids: user => auctions.myBids(user),
    state(id) {
      const a = auctions.byId(id);
      if (!a) fail('Auction unavailable.', 404);
      return { status: a.status, ends: a.ends, highest: a.highest ?? null, bids: a.bid_count };
    },
    sellerProfile(id) {
      const seller = users.byId(id);
      if (!seller || seller.role !== 'seller') fail('Seller unavailable.', 404);
      return { seller, rating: users.sellerRating(id), reviews: orders.reviewsFor(id), auctions: auctions.bySeller(id).filter(a => a.status !== 'cancelled') };
    }
  };
}
