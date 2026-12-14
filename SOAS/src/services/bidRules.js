// Strategy pattern: each bidding rule is an interchangeable strategy with the same signature.
// BiddingService runs the ordered rule list and stops at the first violation.
export const rules = [
  function sellerCannotBid({ auction, buyer }) {
    return auction.seller_id === buyer.id ? 'You cannot bid on your own auction.' : null;
  },
  function auctionMustBeOpen({ auction, now }) {
    return auction.status !== 'open' || auction.ends <= now ? 'This auction is closed or unavailable.' : null;
  },
  function leaderCannotOutbidSelf({ leader, buyer }) {
    return leader && leader.buyer_id === buyer.id ? 'You already hold the highest bid.' : null;
  },
  function meetsOpeningAmount({ auction, leader, amount }) {
    return !leader && amount < auction.opening ? 'Your first bid must be at least the opening amount.' : null;
  },
  function meetsMinimumIncrement({ auction, leader, amount }) {
    return leader && amount < leader.amount + auction.increment ? 'Your bid must exceed the current bid by at least the minimum increment.' : null;
  }
];
export const firstViolation = ctx => { for (const rule of rules) { const error = rule(ctx); if (error) return error; } return null; };
