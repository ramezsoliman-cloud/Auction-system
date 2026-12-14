// Repository: categories, auctions, bids, watchlist.
const BASE = `SELECT a.*, c.name AS category, u.name AS seller, w.name AS winner,
  (SELECT max(amount) FROM bids WHERE auction_id=a.id) AS highest,
  (SELECT count(*) FROM bids WHERE auction_id=a.id) AS bid_count
  FROM auctions a JOIN categories c ON c.id=a.category_id JOIN users u ON u.id=a.seller_id
  LEFT JOIN users w ON w.id=a.winner_id`;
export function auctionModel(db) {
  return {
    categories: () => db.all('SELECT * FROM categories ORDER BY name'),
    category: id => db.get('SELECT * FROM categories WHERE id=?', id),
    addCategory: name => db.run('INSERT INTO categories(name) VALUES(?)', name).lastInsertRowid,
    renameCategory: (id, name) => db.run('UPDATE categories SET name=? WHERE id=?', name, id).changes,
    byId: id => db.get(BASE + ' WHERE a.id=?', id),
    create: a => db.run(`INSERT INTO auctions(seller_id,category_id,title,description,image_url,opening,reserve,increment,ends,created)
      VALUES(?,?,?,?,?,?,?,?,?,?)`, a.seller_id, a.category_id, a.title, a.description, a.image_url, a.opening, a.reserve, a.increment, a.ends, Date.now()).lastInsertRowid,
    update: (id, f) => db.run('UPDATE auctions SET title=?,description=?,image_url=?,category_id=? WHERE id=?', f.title, f.description, f.image_url, f.category_id, id),
    updateDescription: (id, description) => db.run('UPDATE auctions SET description=? WHERE id=?', description, id),
    setStatus: (id, status) => db.run("UPDATE auctions SET status=? WHERE id=? AND status='open'", status, id).changes,
    extend: (id, ends) => db.run('UPDATE auctions SET ends=?,extensions=extensions+1 WHERE id=?', ends, id),
    close: (id, winner, price, reserveMet) => db.run("UPDATE auctions SET status='closed',winner_id=?,final_price=?,reserve_met=? WHERE id=?", winner, price, reserveMet, id),
    overdue: now => db.all("SELECT * FROM auctions WHERE status='open' AND ends<=?", now),
    hasOverdue: now => Boolean(db.get("SELECT id FROM auctions WHERE status='open' AND ends<=? LIMIT 1", now)),
    search({ q = '', category = 0, status = 'open', sort = 'ending', page = 1, size = 9 }) {
      const where = ['(instr(lower(a.title),lower(?))>0 OR instr(lower(a.description),lower(?))>0)'], args = [q, q];
      if (category) { where.push('a.category_id=?'); args.push(category); }
      if (status === 'open') where.push("a.status='open'"); else if (status === 'closed') where.push("a.status='closed'");
      else where.push("a.status<>'cancelled'");
      const order = { ending: 'a.ends ASC', newest: 'a.id DESC', price_low: 'coalesce(highest,a.opening) ASC', price_high: 'coalesce(highest,a.opening) DESC', popular: 'bid_count DESC' }[sort] ?? 'a.ends ASC';
      const total = db.get(`SELECT count(*) AS n FROM auctions a WHERE ${where.join(' AND ')}`, ...args).n;
      const rows = db.all(`${BASE} WHERE ${where.join(' AND ')} ORDER BY ${order}, a.id LIMIT ? OFFSET ?`, ...args, size, (page - 1) * size);
      return { rows, total, pages: Math.max(1, Math.ceil(total / size)) };
    },
    bySeller: id => db.all(BASE + ' WHERE a.seller_id=? ORDER BY a.id DESC', id),
    all: () => db.all(BASE + ' ORDER BY a.id DESC'),
    // bids
    bids: id => db.all('SELECT b.id,b.amount,b.placed,b.buyer_id,u.name FROM bids b JOIN users u ON u.id=b.buyer_id WHERE auction_id=? ORDER BY amount DESC', id),
    leading: id => db.get('SELECT * FROM bids WHERE auction_id=? ORDER BY amount DESC LIMIT 1', id),
    addBid: (auction, buyer, amount) => db.run('INSERT INTO bids(auction_id,buyer_id,amount,placed) VALUES(?,?,?,?)', auction, buyer, amount, Date.now()).lastInsertRowid,
    bidders: id => db.all('SELECT DISTINCT buyer_id FROM bids WHERE auction_id=?', id),
    myBids: buyer => db.all(`SELECT a.id,a.title,a.status,a.ends,a.winner_id,
      (SELECT max(amount) FROM bids WHERE auction_id=a.id AND buyer_id=?) AS mine,
      (SELECT max(amount) FROM bids WHERE auction_id=a.id) AS highest
      FROM auctions a WHERE a.id IN (SELECT auction_id FROM bids WHERE buyer_id=?) ORDER BY a.ends DESC`, buyer, buyer),
    // watchlist
    isWatching: (user, auction) => Boolean(db.get('SELECT 1 AS x FROM watchlist WHERE user_id=? AND auction_id=?', user, auction)),
    watch: (user, auction) => db.run('INSERT OR IGNORE INTO watchlist VALUES(?,?)', user, auction),
    unwatch: (user, auction) => db.run('DELETE FROM watchlist WHERE user_id=? AND auction_id=?', user, auction),
    watchers: id => db.all('SELECT user_id FROM watchlist WHERE auction_id=?', id),
    watchlist: user => db.all(BASE + ' WHERE a.id IN (SELECT auction_id FROM watchlist WHERE user_id=?) ORDER BY a.ends', user)
  };
}
