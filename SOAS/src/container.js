// Composition root (Factory + dependency injection): builds repositories, event bus and services.
import { openDatabase } from './core/db.js';
import { imageStore } from './core/uploads.js';
import { EventBus } from './core/events.js';
import { DEFAULTS } from './core/format.js';
import { userModel } from './models/users.js';
import { auctionModel } from './models/auctions.js';
import { orderModel } from './models/orders.js';
import { adminModel } from './models/admin.js';
import { accountService, hashPassword } from './services/account.js';
import { listingService } from './services/listing.js';
import { catalogService } from './services/catalog.js';
import { biddingService } from './services/bidding.js';
import { closingService } from './services/closing.js';
import { orderService } from './services/orders.js';
import { adminService } from './services/admin.js';
import { notificationService } from './services/notifications.js';

export function buildContainer({ database = 'soas.sqlite', config = {}, adminPassword, uploadDir } = {}) {
  const cfg = { ...DEFAULTS, ...config };
  const db = openDatabase(database), bus = new EventBus();
  const users = userModel(db), auctions = auctionModel(db), orders = orderModel(db), adminRepo = adminModel(db);
  const notifications = notificationService({ adminRepo, bus });
  const images = uploadDir ? imageStore(uploadDir) : imageStore();
  const ctx = { db, bus, config: cfg, users, auctions, orders, adminRepo, images };
  const services = {
    account: accountService(ctx), listing: listingService(ctx), catalog: catalogService(ctx), bidding: biddingService(ctx),
    closing: closingService(ctx), orders: orderService(ctx), admin: adminService(ctx), notifications
  };
  // Seed the first administrator once (password from SOAS_ADMIN_PASSWORD or a documented demo default).
  if (!users.byEmail('admin@soas.local'))
    users.create('Platform Admin', 'admin@soas.local', hashPassword(adminPassword ?? process.env.SOAS_ADMIN_PASSWORD ?? 'Admin@12345!'), 'admin');
  return { ...ctx, services, close: () => db.close() };
}
