// Repository: orders, wallet transactions, reviews.
export function orderModel(db) {
  return {
    create: (auction, buyer, seller, amount) => db.run(
      'INSERT INTO orders(auction_id,buyer_id,seller_id,amount,created,updated) VALUES(?,?,?,?,?,?)', auction, buyer, seller, amount, Date.now(), Date.now()).lastInsertRowid,
    byId: id => db.get(`SELECT o.*, a.title, b.name AS buyer, s.name AS seller FROM orders o
      JOIN auctions a ON a.id=o.auction_id JOIN users b ON b.id=o.buyer_id JOIN users s ON s.id=o.seller_id WHERE o.id=?`, id),
    byAuction: id => db.get('SELECT * FROM orders WHERE auction_id=?', id),
    forBuyer: id => db.all(`SELECT o.*, a.title, s.name AS seller, r.id AS reviewed FROM orders o JOIN auctions a ON a.id=o.auction_id
      JOIN users s ON s.id=o.seller_id LEFT JOIN reviews r ON r.order_id=o.id WHERE o.buyer_id=? ORDER BY o.id DESC`, id),
    forSeller: id => db.all(`SELECT o.*, a.title, b.name AS buyer FROM orders o JOIN auctions a ON a.id=o.auction_id
      JOIN users b ON b.id=o.buyer_id WHERE o.seller_id=? ORDER BY o.id DESC`, id),
    setStatus: (id, status, from) => db.run('UPDATE orders SET status=?,updated=? WHERE id=? AND status=?', status, Date.now(), id, from).changes,
    setFee: (id, fee) => db.run('UPDATE orders SET fee=? WHERE id=?', fee, id),
    stale: before => db.all("SELECT * FROM orders WHERE status='pending_payment' AND created<=?", before),
    addTransaction: (user, order, type, amount) => db.run('INSERT INTO transactions(user_id,order_id,type,amount,created) VALUES(?,?,?,?,?)', user, order, type, amount, Date.now()),
    transactions: user => db.all('SELECT * FROM transactions WHERE user_id=? ORDER BY id DESC LIMIT 50', user),
    addReview: (order, reviewer, seller, rating, comment) => db.run('INSERT INTO reviews(order_id,reviewer_id,seller_id,rating,comment,created) VALUES(?,?,?,?,?,?)', order, reviewer, seller, rating, comment, Date.now()),
    reviewsFor: seller => db.all('SELECT r.*, u.name AS reviewer FROM reviews r JOIN users u ON u.id=r.reviewer_id WHERE seller_id=? ORDER BY r.id DESC', seller)
  };
}
