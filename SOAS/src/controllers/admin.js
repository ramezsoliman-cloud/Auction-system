import * as v from '../views/pages.js';

export default function admin(r, s) {
  const A = ['admin'];
  r.get('/admin', ctx => { ctx.need(A); ctx.page('Dashboard', v.adminDashboard(s.admin.dashboard())); });
  r.get('/admin/users', ctx => { ctx.need(A); const q = ctx.query.get('q') ?? ''; ctx.page('Users', v.adminUsers(s.admin.users(q), ctx.user, q)); });
  r.post('/admin/users/:id/suspend', ctx => { ctx.need(A); s.admin.suspend(ctx.user, ctx.params.id); ctx.redirect('/admin/users', { flash: 'User suspended.' }); });
  r.post('/admin/users/:id/reactivate', ctx => { ctx.need(A); s.admin.reactivate(ctx.user, ctx.params.id); ctx.redirect('/admin/users', { flash: 'User reactivated.' }); });
  r.get('/admin/auctions', ctx => { ctx.need(A); ctx.page('Moderate auctions', v.adminAuctions(ctx.container.auctions.all(), ctx.user)); });
  r.post('/admin/auctions/:id/remove', ctx => { ctx.need(A); s.admin.removeAuction(ctx.user, ctx.params.id, 'Removed by a moderator.'); ctx.redirect('/admin/auctions', { flash: 'Auction removed.' }); });
  r.get('/admin/reports', ctx => { ctx.need(A); const st = ctx.query.get('status') ?? 'open'; ctx.page('Reports', v.adminReports(s.admin.reports(st), ctx.user, st)); });
  r.post('/admin/reports/:id/dismiss', ctx => { ctx.need(A); s.admin.resolveReport(ctx.user, ctx.params.id, 'dismiss'); ctx.redirect('/admin/reports', { flash: 'Report dismissed.' }); });
  r.post('/admin/reports/:id/remove', ctx => { ctx.need(A); s.admin.resolveReport(ctx.user, ctx.params.id, 'remove'); ctx.redirect('/admin/reports', { flash: 'Listing removed and report closed.' }); });
  r.get('/admin/categories', ctx => { ctx.need(A); ctx.page('Categories', v.adminCategories(s.listing.categories(), ctx.user)); });
  r.post('/admin/categories', ctx => { ctx.need(A); s.admin.addCategory(ctx.user, ctx.form.get('name')); ctx.redirect('/admin/categories', { flash: 'Category added.' }); });
  r.post('/admin/categories/:id/rename', ctx => { ctx.need(A); s.admin.renameCategory(ctx.user, ctx.params.id, ctx.form.get('name')); ctx.redirect('/admin/categories', { flash: 'Category renamed.' }); });
  r.get('/admin/audit', ctx => { ctx.need(A); ctx.page('Audit log', v.adminAudit(s.admin.auditLog())); });
}
