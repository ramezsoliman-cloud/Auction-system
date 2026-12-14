import { fail, clean, cents } from '../core/errors.js';

export function listingService({ db, auctions, adminRepo, bus, config, images }) {
  const parse = (input, now) => {
    const title = clean(input.title, 120), description = clean(input.description, 2000);
    const category_id = Number(input.category_id), image = clean(input.image_url, 500);
    if (!title || !description) fail('Enter a title and a description within the field limits.');
    if (!auctions.category(category_id)) fail('Choose a valid category.');
    if (image && !/^https?:\/\/[^\s"'<>]+$/i.test(image)) fail('Image address must be an http or https URL.');
    return { title, description, category_id, image_url: image || null };
  };
  return {
    create(user, input, now = Date.now(), file = null) {
      if (user.role !== 'seller') fail('A seller account is required.', 403);
      const f = parse(input, now);
      if (file) f.image_url = images.save(file.data);
      const opening = cents(input.opening), reserve = input.reserve ? cents(input.reserve) : null;
      const increment = input.increment ? cents(input.increment) : 100;
      const ends = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(input.ends ?? '') ? Date.parse(input.ends + 'Z') : NaN;
      if (!opening) fail('Enter a valid opening amount.');
      if (input.reserve && (!reserve || reserve < opening)) fail('Reserve price must be at least the opening amount.');
      if (!increment) fail('Enter a valid minimum bid increment.');
      if (!Number.isFinite(ends) || ends < now + config.minDurationMs || ends > now + config.maxDurationMs)
        fail('Choose a UTC deadline between the minimum duration and 30 days from now.');
      const id = auctions.create({ ...f, seller_id: user.id, opening, reserve, increment, ends });
      bus.emit('audit', { actor: user.id, action: 'auction.created', target: String(id) });
      return id;
    },
    edit(user, id, input, file = null) {
      return db.tx(() => {
        const a = auctions.byId(id);
        if (!a || a.seller_id !== user.id || a.status !== 'open') fail('Editable listing unavailable.', 404);
        if (a.bid_count > 0) {
          const description = clean(input.description, 2000);
          if (!description) fail('Enter a description.');
          auctions.updateDescription(id, description);
        } else { const f = parse(input); if (file) f.image_url = images.save(file.data); else if (!f.image_url) f.image_url = a.image_url; auctions.update(id, f); }
        bus.emit('audit', { actor: user.id, action: 'auction.edited', target: String(id) });
      });
    },
    cancel(user, id) {
      return db.tx(() => {
        const a = auctions.byId(id);
        if (!a || a.seller_id !== user.id) fail('Listing unavailable.', 404);
        if (a.status !== 'open') fail('Only open auctions can be cancelled.', 409);
        if (a.bid_count > 0) fail('An auction that already has bids cannot be cancelled by the seller.', 409);
        auctions.setStatus(id, 'cancelled');
        bus.emit('auction.cancelled', { auction: a, by: user.id, reason: 'The seller cancelled the listing.' });
        bus.emit('audit', { actor: user.id, action: 'auction.cancelled', target: String(id) });
      });
    },
    report(user, id, reasonRaw) {
      const reason = clean(reasonRaw, 500), a = auctions.byId(id);
      if (!a) fail('Auction unavailable.', 404);
      if (a.seller_id === user.id) fail('You cannot report your own listing.', 403);
      if (reason.length < 10) fail('Describe the problem in at least 10 characters.');
      try { adminRepo.addReport(user.id, id, reason); }
      catch (e) { if (e.errcode === 2067) fail('You have already reported this listing.', 409); throw e; }
      bus.emit('audit', { actor: user.id, action: 'report.created', target: String(id) });
    },
    mine: id => auctions.bySeller(id),
    categories: () => auctions.categories()
  };
}
