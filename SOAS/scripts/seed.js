// Demo data for the live demonstration, screenshots and manual testing.
// Usage: node scripts/seed.js   (creates soas.sqlite if missing; run on a fresh database)
import { buildContainer } from '../src/container.js';
import { hashPassword } from '../src/services/account.js';

export function seed(c, now = Date.now()) {
  const pw = hashPassword('Passw0rd!long'), mk = (n, e, r) => c.users.create(n, e, pw, r);
  const sam = mk('Sara Seller', 'seller@soas.demo', 'seller'), omar = mk('Omar Vintage', 'omar@soas.demo', 'seller');
  const ali = mk('Ali Buyer', 'buyer@soas.demo', 'buyer'), mona = mk('Mona Bidder', 'mona@soas.demo', 'buyer'), kareem = mk('Kareem Collector', 'kareem@soas.demo', 'buyer');
  for (const id of [ali, mona, kareem]) c.users.adjustBalance(id, 500000);
  const H = 3600_000, cat = n => c.auctions.categories().find(x => x.name === n).id;
  const add = (seller, category, title, description, img, opening, reserve, inc, hours) => c.auctions.create({
    seller_id: seller, category_id: cat(category), title, description, image_url: '/img/products/' + img + '.jpg', opening, reserve, increment: inc, ends: now + hours * H });
  const items = [
    [sam, 'Electronics', 'Vintage Film Camera', 'Fully working 35mm rangefinder with leather case and 50mm lens.', 'camera', 12000, 20000, 500, 5],
    [sam, 'Fashion', 'Classic Automatic Watch', 'Stainless steel automatic watch, recently serviced, original strap.', 'watch', 30000, 45000, 1000, 27],
    [omar, 'Collectibles', 'Acoustic Guitar (1978)', 'Solid spruce top, warm tone, minor cosmetic wear. Case included.', 'guitar', 25000, null, 1000, 52],
    [omar, 'Electronics', 'Ultrabook Laptop 14"', '16 GB RAM, 512 GB SSD, 14-inch display, battery health 92%.', 'laptop', 40000, 60000, 2000, 3],
    [sam, 'Sports', 'Road Bike - Carbon Frame', 'Size 54, Shimano 105 groupset, lightly used, serviced last month.', 'bike', 55000, 70000, 2500, 75],
    [omar, 'Books & Media', 'First-Edition Book Set', 'Three first-edition hardcovers in excellent condition.', 'book', 8000, null, 500, 30],
    [sam, 'Home & Garden', 'Hand-painted Ceramic Vase', 'Artisan vase, 32 cm tall, signed on the base.', 'vase', 4500, null, 250, 11],
    [omar, 'Sports', 'Official Match Football', 'Size 5 match ball, unused, with original box.', 'ball', 3000, null, 200, 8]
  ];
  const ids = items.map(i => add(...i));
  const place = (auction, buyer, amount) => c.auctions.addBid(auction, buyer, amount);
  place(ids[0], ali, 12000); place(ids[0], mona, 13000); place(ids[0], kareem, 14500);
  place(ids[1], mona, 30000); place(ids[1], ali, 31000);
  place(ids[3], kareem, 40000); place(ids[3], ali, 42000); place(ids[3], mona, 44000);
  place(ids[6], ali, 4500);
  c.adminRepo.notify(ali, ids[0], 'You were outbid on "Vintage Film Camera". Current bid: $145.00.');
  c.adminRepo.notify(ali, ids[3], 'You were outbid on "Ultrabook Laptop 14"". Current bid: $440.00.');
  c.adminRepo.notify(sam, ids[0], 'New bid of $145.00 on "Vintage Film Camera".');
  return { sam, omar, ali, mona, kareem, ids };
}

if (import.meta.url === new URL(process.argv[1], 'file://').href || process.argv[1]?.endsWith('seed.js')) {
  const c = buildContainer({ database: process.env.SOAS_DB ?? 'soas.sqlite' });
  if (c.users.byEmail('seller@soas.demo')) console.log('Demo data already present - nothing to do.');
  else { seed(c); console.log('Demo data created. Accounts (password Passw0rd!long): seller@soas.demo, omar@soas.demo, buyer@soas.demo, mona@soas.demo, kareem@soas.demo. Admin: admin@soas.local / Admin@12345!'); }
  c.close();
}
