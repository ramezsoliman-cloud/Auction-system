// Observer: subscribes to domain events and writes in-app notifications and audit rows.
import { money } from '../core/format.js';
export function notificationService({ adminRepo, bus }) {
  const n = (user, auction, msg) => user && adminRepo.notify(user, auction, msg);
  bus.on('audit', ({ actor, action, target }) => adminRepo.audit(actor ?? null, action, target));
  bus.on('bid.placed', ({ auction, buyer, amount, previous, extended }) => {
    if (previous && previous.buyer_id !== buyer.id) n(previous.buyer_id, auction.id, `You were outbid on "${auction.title}". Current bid: ${money(amount)}.`);
    n(auction.seller_id, auction.id, `New bid of ${money(amount)} on "${auction.title}".` + (extended ? ' The deadline was extended.' : ''));
  });
  bus.on('auction.closed', ({ auction, winnerId, price, reserveMet, hadBids, orderId, bidders, watchers }) => {
    if (winnerId) {
      n(winnerId, auction.id, `You won "${auction.title}" for ${money(price)}. Pay within 72 hours.`);
      n(auction.seller_id, auction.id, `"${auction.title}" sold for ${money(price)}. Awaiting buyer payment.`);
    } else n(auction.seller_id, auction.id, hadBids && !reserveMet
      ? `"${auction.title}" ended without a sale: the reserve price was not met.` : `"${auction.title}" ended with no bids.`);
    for (const b of bidders) if (b !== winnerId) n(b, auction.id, `"${auction.title}" has ended and you did not win.`);
    for (const w of watchers) if (!bidders.includes(w) && w !== auction.seller_id) n(w, auction.id, `Watched auction "${auction.title}" has ended.`);
  });
  bus.on('auction.cancelled', ({ auction, reason, bidders = [] }) => {
    n(auction.seller_id, auction.id, `"${auction.title}" was cancelled. ${reason}`);
    for (const b of bidders) n(b, auction.id, `"${auction.title}" was cancelled. ${reason}`);
  });
  bus.on('order.paid', ({ order, fee }) => n(order.seller_id, order.auction_id, `Payment received for "${order.title}": ${money(order.amount - fee)} credited after fees. Please ship the item.`));
  bus.on('order.shipped', ({ order }) => n(order.buyer_id, order.auction_id, `"${order.title}" has been shipped. Confirm receipt when it arrives.`));
  bus.on('order.completed', ({ order }) => n(order.seller_id, order.auction_id, `The buyer confirmed receipt of "${order.title}". Order complete.`));
  bus.on('order.expired', ({ order }) => { n(order.buyer_id, order.auction_id, 'An unpaid order expired after 72 hours.'); n(order.seller_id, order.auction_id, 'A buyer did not pay in time; the order expired.'); });
  bus.on('review.created', ({ order, rating }) => n(order.seller_id, order.auction_id, `You received a ${rating}-star review for "${order.title}".`));
  bus.on('report.resolved', ({ report, decision }) => n(report.reporter_id, report.auction_id, decision === 'remove' ? 'Thank you. The listing you reported was removed.' : 'Thank you. A moderator reviewed your report and took no action.'));
  return {
    list: adminRepo.notifications, unread: adminRepo.unread, markRead: adminRepo.markRead, markAllRead: adminRepo.markAllRead
  };
}
