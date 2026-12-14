// Repository: notifications, reports, audit log, platform statistics.
export function adminModel(db) {
  return {
    notify: (user, auction, message) => db.run('INSERT INTO notifications(user_id,auction_id,message,created) VALUES(?,?,?,?)', user, auction, message, Date.now()),
    notifications: user => db.all('SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 100', user),
    unread: user => db.get('SELECT count(*) AS n FROM notifications WHERE user_id=? AND is_read=0', user).n,
    markRead: (user, id) => db.run('UPDATE notifications SET is_read=1 WHERE user_id=? AND id=?', user, id),
    markAllRead: user => db.run('UPDATE notifications SET is_read=1 WHERE user_id=?', user),
    addReport: (reporter, auction, reason) => db.run('INSERT INTO reports(reporter_id,auction_id,reason,created) VALUES(?,?,?,?)', reporter, auction, reason, Date.now()).lastInsertRowid,
    reports: (status = 'open') => db.all(`SELECT r.*, a.title, u.name AS reporter FROM reports r JOIN auctions a ON a.id=r.auction_id
      JOIN users u ON u.id=r.reporter_id WHERE r.status=? ORDER BY r.id DESC`, status),
    report: id => db.get('SELECT * FROM reports WHERE id=?', id),
    resolveReport: (id, status, admin) => db.run("UPDATE reports SET status=?,resolver_id=? WHERE id=? AND status='open'", status, admin, id).changes,
    audit: (actor, action, target = '') => db.run('INSERT INTO audit_log(actor_id,action,target,created) VALUES(?,?,?,?)', actor, action, target, Date.now()),
    auditLog: () => db.all('SELECT l.*, u.name AS actor FROM audit_log l LEFT JOIN users u ON u.id=l.actor_id ORDER BY l.id DESC LIMIT 200'),
    stats: () => ({
      users: db.get('SELECT count(*) AS n FROM users').n,
      sellers: db.get("SELECT count(*) AS n FROM users WHERE role='seller'").n,
      buyers: db.get("SELECT count(*) AS n FROM users WHERE role='buyer'").n,
      open: db.get("SELECT count(*) AS n FROM auctions WHERE status='open'").n,
      closed: db.get("SELECT count(*) AS n FROM auctions WHERE status='closed'").n,
      cancelled: db.get("SELECT count(*) AS n FROM auctions WHERE status='cancelled'").n,
      bids: db.get('SELECT count(*) AS n FROM bids').n,
      volume: db.get("SELECT coalesce(sum(amount),0) AS n FROM orders WHERE status IN ('paid','shipped','completed')").n,
      fees: db.get("SELECT coalesce(sum(fee),0) AS n FROM orders WHERE status IN ('paid','shipped','completed')").n,
      openReports: db.get("SELECT count(*) AS n FROM reports WHERE status='open'").n
    }),
    categoryStats: () => db.all(`SELECT c.name, count(a.id) AS auctions FROM categories c LEFT JOIN auctions a ON a.category_id=c.id GROUP BY c.id ORDER BY auctions DESC`)
  };
}
