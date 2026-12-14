import * as v from '../views/pages.js';
import { cents } from '../core/errors.js';

export default function auth(r, s) {
  const form = register => ctx => ctx.page(register ? 'Create account' : 'Sign in', v.account(register));
  r.get('/login', form(false)); r.get('/register', form(true));
  const guarded = (register, action) => ctx => {
    try { action(ctx); } catch (e) {
      if (!e.status || e.status >= 500) throw e;
      ctx.pageError(register ? 'Create account' : 'Sign in', v.account(register), e.status, e.message);
    }
  };
  r.post('/login', guarded(false, ctx => {
    const token = s.account.login(ctx.form.get('email'), ctx.form.get('password'), ctx.token);
    ctx.sessionCookie(token); ctx.redirect('/', { flash: 'Signed in.' });
  }));
  r.post('/register', guarded(true, ctx => {
    const token = s.account.register(Object.fromEntries(ctx.form), ctx.token);
    ctx.sessionCookie(token); ctx.redirect('/', { flash: 'Welcome to SOAS! Your account is ready.' });
  }));
  r.post('/logout', ctx => { s.account.logout(ctx.token); ctx.sessionCookie(''); ctx.redirect('/', { flash: 'Signed out.' }); });
  r.get('/profile', ctx => { ctx.need(); ctx.page('Profile', v.profile(s.account.profile(ctx.user.id), ctx.user, s.account.rating(ctx.user.id))); });
  r.post('/profile', ctx => { ctx.need(); s.account.updateProfile(ctx.user.id, Object.fromEntries(ctx.form)); ctx.redirect('/profile', { flash: 'Profile saved.' }); });
  r.post('/profile/password', ctx => {
    ctx.need();
    const token = s.account.changePassword(ctx.user.id, ctx.form.get('current'), ctx.form.get('next'), ctx.token);
    ctx.sessionCookie(token); ctx.redirect('/profile', { flash: 'Password changed. Other sessions were signed out.' });
  });
  r.get('/wallet', ctx => { ctx.need(['buyer', 'seller']); const me = s.account.profile(ctx.user.id); ctx.page('Wallet', v.wallet(ctx.user, me.balance, s.orders.transactions(ctx.user.id))); });
  r.post('/wallet/topup', ctx => { ctx.need(['buyer', 'seller']); s.orders.topUp(ctx.user, cents(ctx.form.get('amount'))); ctx.redirect('/wallet', { flash: 'Funds added to your demo wallet.' }); });
  r.get('/notifications', ctx => { ctx.need(); ctx.page('Notifications', v.notices(s.notifications.list(ctx.user.id), ctx.user)); });
  r.post('/notifications/read', ctx => { ctx.need(); s.notifications.markAllRead(ctx.user.id); ctx.redirect('/notifications'); });
  r.post('/notifications/:id/read', ctx => { ctx.need(); s.notifications.markRead(ctx.user.id, ctx.params.id); ctx.redirect('/notifications'); });
}
