import { fail } from '../core/errors.js';
import { firstViolation } from './bidRules.js';
export function biddingService({ db, auctions, bus, config }) {
  return {
    placeBid(buyer, auctionId, amount, now = Date.now()) {
      if (buyer.role !== 'buyer') fail('A buyer account is required.', 403);
      if (!amount) fail('Enter a valid bid amount.');
      return db.tx(() => {
        const auction = auctions.byId(auctionId);
        if (!auction || auction.status === 'cancelled') fail('This auction is closed or unavailable.', 404);
        const leader = auctions.leading(auctionId);
        const violation = firstViolation({ auction, buyer, leader, amount, now });
        if (violation) fail(violation, 409);
        auctions.addBid(auctionId, buyer.id, amount);
        let ends = auction.ends, extended = false;
        if (auction.ends - now < config.antiSnipeMs && auction.extensions < config.maxExtensions) {
          ends = now + config.antiSnipeMs; auctions.extend(auctionId, ends); extended = true;
        }
        bus.emit('bid.placed', { auction, buyer, amount, previous: leader, extended, ends });
        return { amount, extended, ends };
      });
    }
  };
}
