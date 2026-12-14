import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { fail, clean } from '../core/errors.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DUMMY = randomBytes(16).toString('hex') + ':' + scryptSync('dummy', 'dummy', 64).toString('hex');
export const hashPassword = password => { const salt = randomBytes(16).toString('hex'); return salt + ':' + scryptSync(password, salt, 64).toString('hex'); };
export const verifyPassword = (password, stored) => {
  const [salt, hash] = stored.split(':');
  return timingSafeEqual(scryptSync(password, salt, 64), Buffer.from(hash, 'hex'));
};
const strong = p => p.length >= 10 && p.length <= 128 && /[A-Za-z]/.test(p) && /\d/.test(p);

export function accountService({ db, users, bus, config }) {
  return {
    register(input, previousToken = '') {
      const name = clean(input.name, 80), email = clean(input.email, 254).toLowerCase(), password = String(input.password ?? '');
      const phone = clean(input.phone, 20) || null;
      if (!name || !EMAIL.test(email)) fail('Enter your name and a valid email address.');
      if (!strong(password)) fail('Password must be 10-128 characters and include a letter and a number.');
      if (!['buyer', 'seller'].includes(input.role)) fail('Choose a buyer or seller account.');
      if (phone && !/^[0-9+\-\s]{6,20}$/.test(phone)) fail('Enter a valid phone number.');
      return db.tx(() => {
        if (users.byEmail(email)) fail('That email cannot be registered.', 409);
        const id = users.create(name, email, hashPassword(password), input.role, phone);
        bus.emit('audit', { actor: id, action: 'user.registered', target: email });
        return users.openSession(id, previousToken);
      });
    },
    login(emailRaw, passwordRaw, previousToken = '') {
      const email = clean(emailRaw, 254).toLowerCase(), password = String(passwordRaw ?? '').slice(0, 128);
      const user = users.byEmail(email);
      if (!user) { try { verifyPassword(password, DUMMY); } catch { /* constant-time dummy check */ } fail('Email or password is incorrect.', 401); }
      if (user.locked_until > Date.now()) fail('Too many failed attempts. Try again in a few minutes.', 423);
      if (!verifyPassword(password, user.password)) {
        const count = user.failed_logins + 1, lock = count >= config.lockAfterFailures;
        users.recordFailure(user.id, lock ? 0 : count, lock ? Date.now() + config.lockMs : 0);
        if (lock) bus.emit('audit', { actor: user.id, action: 'user.locked', target: email });
        fail('Email or password is incorrect.', 401);
      }
      if (user.status === 'suspended') fail('This account has been suspended. Contact support.', 403);
      users.clearFailures(user.id);
      return users.openSession(user.id, previousToken);
    },
    logout: token => users.closeSession(token),
    updateProfile(id, input) {
      const name = clean(input.name, 80), phone = clean(input.phone, 20) || null, bio = clean(input.bio, 500) || null;
      if (!name) fail('Name is required.');
      if (phone && !/^[0-9+\-\s]{6,20}$/.test(phone)) fail('Enter a valid phone number.');
      users.updateProfile(id, name, phone, bio);
    },
    changePassword(id, current, next, previousToken) {
      const user = users.byId(id);
      if (!verifyPassword(String(current ?? ''), user.password)) fail('Current password is incorrect.', 401);
      if (!strong(String(next ?? ''))) fail('Password must be 10-128 characters and include a letter and a number.');
      return db.tx(() => {
        users.setPassword(id, hashPassword(next));
        users.closeAllSessions(id);
        bus.emit('audit', { actor: id, action: 'user.password_changed', target: user.email });
        return users.openSession(id, previousToken);
      });
    },
    profile: id => users.byId(id),
    rating: id => users.sellerRating(id)
  };
}
