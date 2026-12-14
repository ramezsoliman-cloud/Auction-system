// Database bootstrap: schema, indexes, constants. SQLite via node:sqlite (no external dependency).
import { DatabaseSync } from 'node:sqlite';

export const SCHEMA = `
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL, phone TEXT, bio TEXT,
  role TEXT NOT NULL CHECK(role IN ('buyer','seller','admin')),
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','suspended')),
  balance INTEGER NOT NULL DEFAULT 0 CHECK(balance>=0),
  failed_logins INTEGER NOT NULL DEFAULT 0, locked_until INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  csrf TEXT NOT NULL, expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS auctions (
  id INTEGER PRIMARY KEY, seller_id INTEGER NOT NULL REFERENCES users(id),
  category_id INTEGER NOT NULL REFERENCES categories(id),
  title TEXT NOT NULL, description TEXT NOT NULL, image_url TEXT,
  opening INTEGER NOT NULL CHECK(opening>0), reserve INTEGER CHECK(reserve IS NULL OR reserve>=opening),
  increment INTEGER NOT NULL DEFAULT 100 CHECK(increment>0),
  ends INTEGER NOT NULL, extensions INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','closed','cancelled')),
  winner_id INTEGER REFERENCES users(id), final_price INTEGER, reserve_met INTEGER,
  created INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS bids (
  id INTEGER PRIMARY KEY, auction_id INTEGER NOT NULL REFERENCES auctions(id),
  buyer_id INTEGER NOT NULL REFERENCES users(id), amount INTEGER NOT NULL CHECK(amount>0),
  placed INTEGER NOT NULL, UNIQUE(auction_id,amount)
);
CREATE TABLE IF NOT EXISTS watchlist (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  auction_id INTEGER NOT NULL REFERENCES auctions(id) ON DELETE CASCADE,
  PRIMARY KEY(user_id,auction_id)
);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  auction_id INTEGER REFERENCES auctions(id), message TEXT NOT NULL,
  is_read INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY, auction_id INTEGER NOT NULL UNIQUE REFERENCES auctions(id),
  buyer_id INTEGER NOT NULL REFERENCES users(id), seller_id INTEGER NOT NULL REFERENCES users(id),
  amount INTEGER NOT NULL, fee INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending_payment'
    CHECK(status IN ('pending_payment','paid','shipped','completed','expired')),
  created INTEGER NOT NULL, updated INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id),
  order_id INTEGER REFERENCES orders(id),
  type TEXT NOT NULL CHECK(type IN ('topup','payment','sale','fee')),
  amount INTEGER NOT NULL, created INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL UNIQUE REFERENCES orders(id),
  reviewer_id INTEGER NOT NULL REFERENCES users(id), seller_id INTEGER NOT NULL REFERENCES users(id),
  rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5), comment TEXT, created INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY, reporter_id INTEGER NOT NULL REFERENCES users(id),
  auction_id INTEGER NOT NULL REFERENCES auctions(id), reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','dismissed','actioned')),
  resolver_id INTEGER REFERENCES users(id), created INTEGER NOT NULL,
  UNIQUE(reporter_id,auction_id)
);
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY, actor_id INTEGER REFERENCES users(id),
  action TEXT NOT NULL, target TEXT, created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS bids_auction_amount ON bids(auction_id,amount DESC);
CREATE INDEX IF NOT EXISTS bids_buyer ON bids(buyer_id);
CREATE INDEX IF NOT EXISTS auctions_expiry ON auctions(status,ends);
CREATE INDEX IF NOT EXISTS auctions_category ON auctions(category_id);
CREATE INDEX IF NOT EXISTS auctions_seller ON auctions(seller_id);
CREATE INDEX IF NOT EXISTS notifications_user ON notifications(user_id,is_read,id);
CREATE INDEX IF NOT EXISTS orders_buyer ON orders(buyer_id);
CREATE INDEX IF NOT EXISTS orders_seller ON orders(seller_id);
`;

export const DEFAULT_CATEGORIES = ['Electronics', 'Fashion', 'Home & Garden', 'Collectibles', 'Vehicles', 'Books & Media', 'Sports', 'Other'];

/** Thin wrapper around DatabaseSync: prepared-statement helpers and an IMMEDIATE transaction. */
export function openDatabase(path = 'soas.sqlite') {
  const raw = new DatabaseSync(path);
  raw.exec(SCHEMA);
  const count = raw.prepare('SELECT count(*) AS n FROM categories').get().n;
  if (!count) for (const name of DEFAULT_CATEGORIES) raw.prepare('INSERT INTO categories(name) VALUES(?)').run(name);
  let depth = 0;
  return {
    raw,
    get: (sql, ...args) => raw.prepare(sql).get(...args),
    all: (sql, ...args) => raw.prepare(sql).all(...args),
    run: (sql, ...args) => raw.prepare(sql).run(...args),
    /** Runs action atomically. Re-entrant: nested calls join the outer transaction. */
    tx(action) {
      if (depth > 0) return action();
      raw.exec('BEGIN IMMEDIATE'); depth++;
      try { const result = action(); raw.exec('COMMIT'); return result; }
      catch (error) { raw.exec('ROLLBACK'); throw error; }
      finally { depth--; }
    },
    close: () => raw.close()
  };
}
