import { escape } from '../core/format.js';
export { escape };
export const csrf = user => user ? `<input type="hidden" name="_csrf" value="${user.csrf}">` : '';
export const btn = (label, cls = 'btn-primary', extra = '') => `<button class="btn ${cls}" type="submit" ${extra}>${label}</button>`;
export const field = (label, name, { type = 'text', value = '', attrs = '', required = true, help = '' } = {}) =>
  `<div class="mb-3"><label class="form-label" for="f-${name}">${label}</label>
  <input class="form-control" id="f-${name}" name="${name}" type="${type}" value="${escape(value)}" ${required ? 'required' : ''} ${attrs}>${help ? `<div class="form-text">${help}</div>` : ''}</div>`;
export const select = (label, name, options, selected) => `<div class="mb-3"><label class="form-label" for="f-${name}">${label}</label>
  <select class="form-select" id="f-${name}" name="${name}">${options.map(([v, t]) => `<option value="${escape(v)}" ${String(v) === String(selected) ? 'selected' : ''}>${escape(t)}</option>`).join('')}</select></div>`;
export const badge = status => ({ open: 'text-bg-success', closed: 'text-bg-secondary', cancelled: 'text-bg-danger', pending_payment: 'text-bg-warning', paid: 'text-bg-info', shipped: 'text-bg-primary', completed: 'text-bg-success', expired: 'text-bg-danger', active: 'text-bg-success', suspended: 'text-bg-danger' }[status] ?? 'text-bg-light');
export const statusBadge = s => `<span class="badge ${badge(s)}">${escape(s.replace('_', ' '))}</span>`;

export function layout({ title, body, user, flash, unread = 0, path = '/' }) {
  const link = (href, label, badgeText = '') => `<li class="nav-item"><a class="nav-link ${path === href ? 'active' : ''}" href="${href}">${label}${badgeText}</a></li>`;
  const nav = !user ? link('/', 'Auctions') + link('/login', 'Sign in') + link('/register', 'Create account') : [
    link('/', 'Auctions'),
    user.role === 'seller' ? link('/seller', 'My auctions') + link('/orders', 'Sales') : '',
    user.role === 'buyer' ? link('/my-bids', 'My bids') + link('/watchlist', 'Watchlist') + link('/orders', 'Orders') : '',
    user.role === 'admin' ? link('/admin', 'Dashboard') + link('/admin/users', 'Users') + link('/admin/reports', 'Reports') + link('/admin/categories', 'Categories') + link('/admin/audit', 'Audit') : '',
    user.role !== 'admin' ? link('/wallet', 'Wallet') : '',
    link('/notifications', 'Notifications', unread ? ` <span class="badge text-bg-danger" id="unread">${unread}</span>` : '')
  ].join('');
  const flashHtml = flash ? `<div role="alert" class="alert alert-${flash.type === 'error' ? 'danger' : 'success'} alert-dismissible fade show">${escape(flash.message)}<button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button></div>` : '';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)} | SOAS</title>
<link rel="stylesheet" href="/vendor/bootstrap.min.css"><link rel="stylesheet" href="/style.css"></head>
<body class="d-flex flex-column min-vh-100">
<nav class="navbar navbar-expand-lg navbar-dark soas-nav" aria-label="Main"><div class="container">
<a class="navbar-brand fw-bold" href="/"><span class="brand-mark">&#9878;</span> SOAS <small class="fw-normal opacity-75 d-none d-sm-inline">Secure Auctions</small></a>
<button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#nav" aria-controls="nav" aria-expanded="false" aria-label="Toggle navigation"><span class="navbar-toggler-icon"></span></button>
<div class="collapse navbar-collapse" id="nav"><ul class="navbar-nav me-auto mb-2 mb-lg-0">${nav}</ul>
${user ? `<div class="d-flex align-items-center gap-2 text-light"><a class="text-light text-decoration-none" href="/profile">${escape(user.name)} <span class="badge text-bg-light text-dark">${user.role}</span></a>
<form method="post" action="/logout">${csrf(user)}<button class="btn btn-outline-light btn-sm">Sign out</button></form></div>` : ''}</div></div></nav>
<main class="container py-4 flex-grow-1">${flashHtml}${body}</main>
<footer class="soas-footer py-3 mt-4"><div class="container small d-flex flex-wrap justify-content-between gap-2">
<span>SOAS &middot; Secure Online Auction System &middot; CSC3201 Software Engineering</span><span>Demo amounts only &middot; No real payments</span></div></footer>
<script src="/vendor/bootstrap.bundle.min.js"></script><script src="/app.js" defer></script></body></html>`;
}
