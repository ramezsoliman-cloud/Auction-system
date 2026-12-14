// Auction finalization (scheduler job) and unpaid-order expiry.
export function closingService({ db, auctions, orders, bus, config }) {
  return {
    finalize(now = Date.now()) {
      if (auctions.hasOverdue(now)) db.tx(() => {
        for (const a of auctions.overdue(now)) {
          const leader = auctions.leading(a.id);
          const metReserve = leader ? (a.reserve == null || leader.amount >= a.reserve) : false;
          let orderId = null;
          if (leader && metReserve) {
            auctions.close(a.id, leader.buyer_id, leader.amount, 1);
            orderId = orders.create(a.id, leader.buyer_id, a.seller_id, leader.amount);
          } else auctions.close(a.id, null, leader?.amount ?? null, leader ? 0 : null);
          bus.emit('auction.closed', { auction: a, winnerId: metReserve ? leader?.buyer_id ?? null : null,
            price: leader?.amount ?? null, reserveMet: metReserve, hadBids: Boolean(leader), orderId,
            bidders: auctions.bidders(a.id).map(b => b.buyer_id), watchers: auctions.watchers(a.id).map(w => w.user_id) });
        }
      });
      const stale = orders.stale(now - config.payWindowMs);
      if (stale.length) db.tx(() => {
        for (const o of stale) if (orders.setStatus(o.id, 'expired', 'pending_payment')) bus.emit('order.expired', { order: o });
      });
    }
  };
}
