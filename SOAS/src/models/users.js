// Repository: users, sessions, wallet balance.
import { randomBytes } from 'node:crypto';
export function userModel(db) {
  return {
    byId: id => db.get('SELECT * FROM users WHERE id=?', id),
    byEmail: email => db.get('SELECT * FROM users WHERE email=?', email),
    create: (name, email, password, role, phone = null) => db.run(
      'INSERT INTO users(name,email,password,role,phone,created) VALUES(?,?,?,?,?,?)', name, email, password, role, phone, Date.now()).lastInsertRowid,
    updateProfile: (id, name, phone, bio) => db.run('UPDATE users SET name=?,phone=?,bio=? WHERE id=?', name, phone, bio, id),
    setPassword: (id, password) => db.run('UPDATE users SET password=? WHERE id=?', password, id),
    setStatus: (id, status) => db.run('UPDATE users SET status=? WHERE id=?', status, id),
    recordFailure: (id, count, lockedUntil) => db.run('UPDATE users SET failed_logins=?,locked_until=? WHERE id=?', count, lockedUntil, id),
    clearFailures: id => db.run('UPDATE users SET failed_logins=0,locked_until=0 WHERE id=?', id),
    adjustBalance: (id, delta) => db.run('UPDATE users SET balance=balance+? WHERE id=? AND balance+?>=0', delta, id, delta).changes,
    list: (q = '') => db.all(`SELECT u.*, (SELECT count(*) FROM auctions WHERE seller_id=u.id) AS auctions,
      (SELECT count(*) FROM bids WHERE buyer_id=u.id) AS bids FROM users u
      WHERE instr(lower(name),lower(?))>0 OR instr(lower(email),lower(?))>0 ORDER BY id`, q, q),
    sellerRating: id => db.get('SELECT round(avg(rating),1) AS avg, count(*) AS n FROM reviews WHERE seller_id=?', id),
    // sessions
    openSession(userId, previous = '') {
      const token = randomBytes(32).toString('hex'), csrf = randomBytes(16).toString('hex'), now = Date.now();
      db.run('DELETE FROM sessions WHERE token=? OR expires<=?', previous, now);
      db.run('INSERT INTO sessions(token,user_id,csrf,expires) VALUES(?,?,?,?)', token, userId, csrf, now + 86400000);
      return token;
    },
    bySession: token => db.get(`SELECT u.id,u.name,u.email,u.role,u.status,u.balance,s.csrf FROM users u
      JOIN sessions s ON s.user_id=u.id WHERE s.token=? AND s.expires>?`, token, Date.now()),
    closeSession: token => db.run('DELETE FROM sessions WHERE token=?', token),
    closeAllSessions: userId => db.run('DELETE FROM sessions WHERE user_id=?', userId)
  };
}
