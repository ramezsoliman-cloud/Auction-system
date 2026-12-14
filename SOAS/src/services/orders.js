import { fail } from '../core/errors.js';
export function orderService({ db, users, orders, bus, config }) {
  const load = id => orders.byId(id) ?? fail('Order unavailable.', 404);
  return {
    topUp(user, amount) {
      if (!amount || amount > config.maxTopUp) fail('Enter an amount between $0.01 and $5,000.00.');
      db.tx(() => { users.adjustBalance(user.id, amount); orders.addTransaction(user.id, null, 'topup', amount);
        bus.emit('audit', { actor: user.id, action: 'wallet.topup', target: String(amount) }); });
    },
    pay(user, id) {
      return db.tx(() => {
        const o = load(id);
        if (o.buyer_id !== user.id) fail('Order unavailable.', 404);
        if (o.status !== 'pending_payment') fail('This order is not awaiting payment.', 409);
        if (!users.adjustBalance(user.id, -o.amount)) fail('Insufficient wallet balance. Add funds first.', 402);
        const fee = Math.round(o.amount * config.feeRate);
        users.adjustBalance(o.seller_id, o.amount - fee);
        orders.setFee(id, fee); orders.setStatus(id, 'paid', 'pending_payment');
        orders.addTransaction(user.id, id, 'payment', -o.amount);
        orders.addTransaction(o.seller_id, id, 'sale', o.amount);
        orders.addTransaction(o.seller_id, id, 'fee', -fee);
        bus.emit('order.paid', { order: o, fee });
        bus.emit('audit', { actor: user.id, action: 'order.paid', target: String(id) });
      });
    },
    ship(user, id) {
      const o = load(id);
      if (o.seller_id !== user.id) fail('Order unavailable.', 404);
      if (!orders.setStatus(id, 'shipped', 'paid')) fail('Only paid orders can be shipped.', 409);
      bus.emit('order.shipped', { order: o });
    },
    confirm(user, id) {
      const o = load(id);
      if (o.buyer_id !== user.id) fail('Order unavailable.', 404);
      if (!orders.setStatus(id, 'completed', 'shipped')) fail('Only shipped orders can be confirmed.', 409);
      bus.emit('order.completed', { order: o });
    },
    forBuyer: id => orders.forBuyer(id),
    forSeller: id => orders.forSeller(id),
    byId: load,
    transactions: id => orders.transactions(id),
    review(user, id, ratingRaw, commentRaw) {
      const o = load(id), rating = Number(ratingRaw), comment = String(commentRaw ?? '').trim().slice(0, 500);
      if (o.buyer_id !== user.id) fail('Order unavailable.', 404);
      if (o.status !== 'completed') fail('You can review a seller after the order is completed.', 409);
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) fail('Choose a rating from 1 to 5.');
      try { orders.addReview(id, user.id, o.seller_id, rating, comment); }
      catch (e) { if (e.errcode === 2067) fail('You have already reviewed this order.', 409); throw e; }
      bus.emit('review.created', { order: o, rating });
    }
  };
}
