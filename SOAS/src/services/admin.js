import { fail, clean } from '../core/errors.js';
export function adminService({ db, users, auctions, adminRepo, bus }) {
  return {
    dashboard: () => ({ stats: adminRepo.stats(), categories: adminRepo.categoryStats() }),
    users: q => users.list(clean(q, 80)),
    suspend(admin, id) {
      const u = users.byId(id);
      if (!u) fail('User unavailable.', 404);
      if (u.role === 'admin') fail('Administrator accounts cannot be suspended.', 403);
      db.tx(() => { users.setStatus(id, 'suspended'); users.closeAllSessions(id);
        bus.emit('audit', { actor: admin.id, action: 'user.suspended', target: u.email }); });
    },
    reactivate(admin, id) {
      const u = users.byId(id);
      if (!u) fail('User unavailable.', 404);
      users.setStatus(id, 'active'); users.clearFailures(id);
      bus.emit('audit', { actor: admin.id, action: 'user.reactivated', target: u.email });
    },
    removeAuction(admin, id, reason = 'Removed by a moderator.') {
      return db.tx(() => {
        const a = auctions.byId(id);
        if (!a) fail('Auction unavailable.', 404);
        if (!auctions.setStatus(id, 'cancelled')) fail('Only open auctions can be removed.', 409);
        bus.emit('auction.cancelled', { auction: a, by: admin.id, reason, bidders: auctions.bidders(id).map(b => b.buyer_id) });
        bus.emit('audit', { actor: admin.id, action: 'auction.removed', target: String(id) });
      });
    },
    reports: status => adminRepo.reports(['open', 'dismissed', 'actioned'].includes(status) ? status : 'open'),
    resolveReport(admin, id, decision) {
      return db.tx(() => {
        const r = adminRepo.report(id);
        if (!r) fail('Report unavailable.', 404);
        if (!['dismiss', 'remove'].includes(decision)) fail('Choose a valid decision.');
        if (decision === 'remove') { try { this.removeAuction(admin, r.auction_id, 'Removed after a user report.'); } catch (e) { if (e.status !== 409) throw e; } }
        if (!adminRepo.resolveReport(id, decision === 'remove' ? 'actioned' : 'dismissed', admin.id)) fail('Report already resolved.', 409);
        bus.emit('report.resolved', { report: r, decision });
        bus.emit('audit', { actor: admin.id, action: 'report.' + decision, target: String(id) });
      });
    },
    addCategory(admin, nameRaw) {
      const name = clean(nameRaw, 40);
      if (!name) fail('Enter a category name.');
      try { auctions.addCategory(name); } catch (e) { if (e.errcode === 2067) fail('That category already exists.', 409); throw e; }
      bus.emit('audit', { actor: admin.id, action: 'category.added', target: name });
    },
    renameCategory(admin, id, nameRaw) {
      const name = clean(nameRaw, 40);
      if (!name) fail('Enter a category name.');
      try { if (!auctions.renameCategory(id, name)) fail('Category unavailable.', 404); }
      catch (e) { if (e.errcode === 2067) fail('That category already exists.', 409); throw e; }
      bus.emit('audit', { actor: admin.id, action: 'category.renamed', target: name });
    },
    auditLog: () => adminRepo.auditLog()
  };
}
