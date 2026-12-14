import { money, when } from '../core/format.js';
import { escape, csrf, btn, field, select, statusBadge, badge } from './layout.js';

const empty = text => `<div class="text-center text-secondary py-5">${escape(text)}</div>`;
const table = (head, rows, cls = '') => `<div class="table-responsive"><table class="table table-hover align-middle ${cls}"><thead><tr>${head.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
const stars = n => '&#9733;'.repeat(n) + '&#9734;'.repeat(5 - n);

export function account(register) {
  return `<div class="row justify-content-center"><div class="col-md-8 col-lg-5"><div class="card form-card shadow-sm"><div class="card-body p-4">
<h1 class="h3 mb-4">${register ? 'Create your account' : 'Welcome back'}</h1><form method="post" novalidate>
${register ? field('Full name', 'name', { attrs: 'maxlength="80" autocomplete="name"' }) : ''}
${field('Email', 'email', { type: 'email', attrs: 'maxlength="254" autocomplete="email"' })}
${field('Password', 'password', { type: 'password', attrs: register ? 'minlength="10" maxlength="128" autocomplete="new-password"' : 'maxlength="128" autocomplete="current-password"', help: register ? 'At least 10 characters with a letter and a number.' : '' })}
${register ? field('Phone (optional)', 'phone', { required: false, attrs: 'maxlength="20" autocomplete="tel"' }) + select('Account type', 'role', [['buyer', 'Buyer - bid on items'], ['seller', 'Seller - list items']], 'buyer') : ''}
${btn(register ? 'Create account' : 'Sign in', 'btn-primary w-100')}</form>
<p class="small text-secondary mt-3 mb-0">${register ? 'Already registered? <a href="/login">Sign in</a>' : 'New here? <a href="/register">Create an account</a>'}</p></div></div></div></div>`;
}

export function catalog({ rows, total, pages, page }, query, categories) {
  const qs = (o) => '?' + new URLSearchParams({ ...query, ...o }).toString();
  const cards = rows.map(r => `<div class="col-12 col-sm-6 col-lg-4"><article class="card auction-card h-100 shadow-sm">
${r.image_url ? `<img src="${escape(r.image_url)}" class="card-img-top auction-img" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<div class="auction-img placeholder-img" aria-hidden="true">&#9878;</div>`}
<div class="card-body d-flex flex-column"><div class="d-flex justify-content-between mb-2">${statusBadge(r.status)}<span class="badge text-bg-light text-dark">${escape(r.category)}</span></div>
<h2 class="h6"><a class="stretched-link text-decoration-none" href="/auctions/${r.id}">${escape(r.title)}</a></h2>
<div class="mt-auto"><div class="price">${money(r.highest ?? r.opening)}</div><div class="small text-secondary">${r.bid_count} bid${r.bid_count === 1 ? '' : 's'} &middot; ends ${when(r.ends)}</div></div></div></article></div>`).join('');
  const pager = pages > 1 ? `<nav aria-label="Pages" class="mt-4"><ul class="pagination justify-content-center flex-wrap">${Array.from({ length: pages }, (_, i) =>
    `<li class="page-item ${i + 1 === page ? 'active' : ''}"><a class="page-link" href="${qs({ page: i + 1 })}">${i + 1}</a></li>`).join('')}</ul></nav>` : '';
  return `<section class="hero rounded-4 p-4 p-md-5 mb-4"><h1 class="display-6 fw-bold">Bid with confidence.</h1><p class="lead mb-0">Timed auctions, transparent bidding and automatic winners.</p></section>
<form class="row g-2 align-items-end mb-4" method="get" role="search">
<div class="col-12 col-md-4"><label class="form-label small mb-1" for="q">Search</label><input class="form-control" id="q" name="q" maxlength="120" placeholder="Search title or description" value="${escape(query.q ?? '')}"></div>
<div class="col-6 col-md-2"><label class="form-label small mb-1" for="category">Category</label><select class="form-select" id="category" name="category"><option value="">All</option>${categories.map(c => `<option value="${c.id}" ${String(c.id) === String(query.category) ? 'selected' : ''}>${escape(c.name)}</option>`).join('')}</select></div>
<div class="col-6 col-md-2"><label class="form-label small mb-1" for="status">Status</label><select class="form-select" id="status" name="status">${[['open', 'Open'], ['closed', 'Closed'], ['all', 'All']].map(([v, t]) => `<option value="${v}" ${(query.status ?? 'open') === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
<div class="col-6 col-md-2"><label class="form-label small mb-1" for="sort">Sort by</label><select class="form-select" id="sort" name="sort">${[['ending', 'Ending soon'], ['newest', 'Newest'], ['price_low', 'Price: low'], ['price_high', 'Price: high'], ['popular', 'Most bids']].map(([v, t]) => `<option value="${v}" ${(query.sort ?? 'ending') === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
<div class="col-6 col-md-2">${btn('Search', 'btn-primary w-100')}</div></form>
<p class="text-secondary small">${total} auction${total === 1 ? '' : 's'} found</p>
<div class="row g-3">${cards || `<div class="col-12">${empty('No auctions match your search.')}</div>`}</div>${pager}`;
}

export function detail(d, user) {
  const { auction: a, bids, order, watching, sellerRating } = d;
  const current = a.highest ?? a.opening;
  const isBuyer = user?.role === 'buyer', open = a.status === 'open';
  let action;
  if (a.status === 'cancelled') action = '<div class="alert alert-danger mb-0">This auction was cancelled.</div>';
  else if (!open) action = `<div class="alert alert-secondary mb-0">Auction closed &middot; ${a.winner ? `Winner: <strong>${escape(a.winner)}</strong> at ${money(a.final_price)}` : a.bid_count ? 'Reserve price not met - no winner.' : 'No bids - no winner.'}</div>`;
  else if (isBuyer) action = `<form method="post" action="/auctions/${a.id}/bid">${csrf(user)}${field('Your bid (USD)', 'amount', { type: 'number', attrs: `min="0.01" step="0.01" inputmode="decimal"`, help: `Minimum next bid: ${money(a.highest ? a.highest + a.increment : a.opening)}` })}${btn('Place bid', 'btn-primary w-100')}</form>`;
  else if (user) action = `<p class="mb-0 text-secondary">${user.role === 'seller' ? 'Seller accounts cannot bid.' : 'Administrators cannot bid.'}</p>`;
  else action = '<a class="btn btn-primary w-100" href="/login">Sign in to bid</a>';
  return `<nav aria-label="breadcrumb"><ol class="breadcrumb"><li class="breadcrumb-item"><a href="/">Auctions</a></li><li class="breadcrumb-item active">${escape(a.category)}</li></ol></nav>
<div class="row g-4"><section class="col-lg-7">
${a.image_url ? `<img class="img-fluid rounded-4 mb-3 detail-img" src="${escape(a.image_url)}" alt="${escape(a.title)}" referrerpolicy="no-referrer">` : ''}
<div class="mb-2">${statusBadge(a.status)} <span class="badge text-bg-light text-dark">${escape(a.category)}</span></div>
<h1 class="h2">${escape(a.title)}</h1>
<p class="text-secondary">Listed by <a href="/sellers/${a.seller_id}">${escape(a.seller)}</a>${sellerRating?.n ? ` &middot; <span class="text-warning">${stars(Math.round(sellerRating.avg))}</span> ${sellerRating.avg} (${sellerRating.n})` : ''}</p>
<p class="description">${escape(a.description)}</p>
<h2 class="h5 mt-4">Bid history</h2>
${bids.length ? `<ul class="list-group" id="bid-history">${bids.map((b, i) => `<li class="list-group-item d-flex justify-content-between ${i === 0 ? 'list-group-item-success' : ''}"><span>${escape(b.name)} <small class="text-secondary">${when(b.placed)}</small></span><strong>${money(b.amount)}</strong></li>`).join('')}</ul>` : '<p class="text-secondary">No bids yet.</p>'}
</section><aside class="col-lg-5"><div class="card shadow-sm sticky-lg-top bid-panel"><div class="card-body">
<p class="mb-0 text-secondary">${a.highest ? 'Current bid' : 'Opening amount'}</p><p class="display-6 fw-semibold mb-1" id="current">${money(current)}</p>
<p class="small text-secondary">${a.bid_count} bid(s) &middot; increment ${money(a.increment)}${a.reserve ? ` &middot; ${a.highest >= a.reserve ? 'reserve met' : 'reserve not met'}` : ''}</p>
${open ? `<p class="mb-3"><strong>Time left:</strong> <span id="countdown" data-ends="${a.ends}">${when(a.ends)}</span><br><small class="text-secondary">Ends ${when(a.ends)} &middot; bids in the last 2 minutes extend the deadline</small></p>` : ''}
${action}
${user && a.status !== 'cancelled' && user.role !== 'admin' ? `<div class="d-flex gap-2 mt-3"><form method="post" action="/auctions/${a.id}/watch">${csrf(user)}${btn(watching ? '&#9733; Watching' : '&#9734; Watch', 'btn-outline-secondary btn-sm')}</form></div>` : ''}
${order && user && (order.buyer_id === user.id || order.seller_id === user.id) ? `<hr><p class="small mb-0">Order status: ${statusBadge(order.status)} <a href="/orders">View orders</a></p>` : ''}
</div></div>
${user && user.id !== a.seller_id && user.role !== 'admin' && a.status !== 'cancelled' ? `<details class="mt-3"><summary class="small text-secondary">Report this listing</summary><form method="post" action="/auctions/${a.id}/report" class="mt-2">${csrf(user)}<label class="form-label small" for="reason">What is wrong?</label><textarea class="form-control mb-2" id="reason" name="reason" minlength="10" maxlength="500" required rows="3"></textarea>${btn('Submit report', 'btn-outline-danger btn-sm')}</form></details>` : ''}
</aside></div>${open ? `<script src="/live.js" defer data-id="${a.id}" data-highest="${a.highest ?? 0}" data-ends="${a.ends}"></script>` : ''}`;
}

export function listingForm(a, categories, user, mode) {
  const editing = mode === 'edit', locked = editing && a?.bid_count > 0;
  return `<div class="row justify-content-center"><div class="col-lg-8"><div class="card shadow-sm"><div class="card-body p-4">
<h1 class="h3 mb-3">${editing ? 'Edit auction' : 'Create auction'}</h1>
${locked ? '<div class="alert alert-info">This auction already has bids. Only the description can be changed.</div>' : ''}
<form method="post" enctype="multipart/form-data">${csrf(user)}
${field('Title', 'title', { value: a?.title, attrs: `maxlength="120" ${locked ? 'readonly' : ''}` })}
<div class="mb-3"><label class="form-label" for="f-description">Description</label><textarea class="form-control" id="f-description" name="description" rows="5" maxlength="2000" required>${escape(a?.description ?? '')}</textarea></div>
${select('Category', 'category_id', categories.map(c => [c.id, c.name]), a?.category_id)}
${locked ? '' : `<div class="mb-3"><label class="form-label" for="f-image">Photo (JPEG, PNG or WebP, max 2 MB)</label><input class="form-control" id="f-image" name="image" type="file" accept="image/jpeg,image/png,image/webp"><div class="form-text">Upload a real photo of the item, or paste an image link below.</div></div>`}
${field('Image link (optional)', 'image_url', { type: 'url', value: a?.image_url?.startsWith('/') ? '' : (a?.image_url ?? ''), required: false, attrs: `maxlength="500" ${locked ? 'readonly' : ''}` })}
${editing ? '' : `<div class="row"><div class="col-md-4">${field('Opening amount (USD)', 'opening', { type: 'number', attrs: 'min="0.01" step="0.01"' })}</div>
<div class="col-md-4">${field('Reserve price (optional)', 'reserve', { type: 'number', required: false, attrs: 'min="0.01" step="0.01"', help: 'Hidden minimum for a sale.' })}</div>
<div class="col-md-4">${field('Minimum increment (USD)', 'increment', { type: 'number', value: '1.00', attrs: 'min="0.01" step="0.01"' })}</div></div>
${field('Deadline (UTC)', 'ends', { type: 'datetime-local', help: 'Between 1 minute and 30 days from now, in UTC.' })}`}
<div class="d-flex gap-2">${btn(editing ? 'Save changes' : 'Publish auction')}<a class="btn btn-outline-secondary" href="${editing ? '/auctions/' + a.id : '/seller'}">Cancel</a></div></form></div></div></div></div>`;
}

export function dashboard(rows, user) {
  return `<div class="d-flex justify-content-between align-items-center mb-3"><h1 class="h3 mb-0">My auctions</h1><a class="btn btn-primary" href="/seller/new">+ Create auction</a></div>
${rows.length ? table(['Title', 'Status', 'Bids', 'Current', 'Ends', ''], rows.map(r => `<tr><td><a href="/auctions/${r.id}">${escape(r.title)}</a></td><td>${statusBadge(r.status)}</td><td>${r.bid_count}</td><td>${money(r.highest ?? r.opening)}</td><td>${when(r.ends)}</td>
<td class="text-end text-nowrap">${r.status === 'open' ? `<a class="btn btn-sm btn-outline-primary" href="/seller/${r.id}/edit">Edit</a>${r.bid_count === 0 ? ` <form class="d-inline" method="post" action="/seller/${r.id}/cancel">${csrf(user)}${btn('Cancel', 'btn-sm btn-outline-danger')}</form>` : ''}` : ''}</td></tr>`)) : empty('You have not listed any auctions yet.')}`;
}

export function myBids(rows, user) {
  return `<h1 class="h3 mb-3">My bids</h1>${rows.length ? table(['Auction', 'Status', 'My highest', 'Current high', 'Result'], rows.map(r => {
    const result = r.status === 'open' ? (r.mine === r.highest ? '<span class="text-success fw-semibold">Leading</span>' : '<span class="text-danger">Outbid</span>') : r.winner_id === user.id ? '<span class="text-success fw-semibold">Won</span>' : r.status === 'cancelled' ? 'Cancelled' : 'Lost';
    return `<tr><td><a href="/auctions/${r.id}">${escape(r.title)}</a></td><td>${statusBadge(r.status)}</td><td>${money(r.mine)}</td><td>${money(r.highest)}</td><td>${result}</td></tr>`; })) : empty('You have not placed any bids yet.')}`;
}

export function watchlist(rows) {
  return `<h1 class="h3 mb-3">Watchlist</h1>${rows.length ? table(['Auction', 'Status', 'Current', 'Ends'], rows.map(r => `<tr><td><a href="/auctions/${r.id}">${escape(r.title)}</a></td><td>${statusBadge(r.status)}</td><td>${money(r.highest ?? r.opening)}</td><td>${when(r.ends)}</td></tr>`)) : empty('You are not watching any auctions.')}`;
}

export function notices(rows, user) {
  return `<div class="d-flex justify-content-between align-items-center mb-3"><h1 class="h3 mb-0">Notifications</h1>
${rows.some(r => !r.is_read) ? `<form method="post" action="/notifications/read">${csrf(user)}${btn('Mark all as read', 'btn-outline-secondary btn-sm')}</form>` : ''}</div>
${rows.length ? `<ul class="list-group">${rows.map(r => `<li class="list-group-item d-flex justify-content-between align-items-start gap-2 ${r.is_read ? '' : 'list-group-item-primary'}">
<div>${r.is_read ? '' : '<span class="badge text-bg-primary me-1">New</span>'}${r.auction_id ? `<a href="/auctions/${r.auction_id}">${escape(r.message)}</a>` : escape(r.message)}<div class="small text-secondary">${when(r.created)}</div></div>
${r.is_read ? '' : `<form method="post" action="/notifications/${r.id}/read">${csrf(user)}${btn('Read', 'btn-sm btn-outline-secondary')}</form>`}</li>`).join('')}</ul>` : empty('No notifications yet.')}`;
}

export function orders(rows, user) {
  const buyer = user.role === 'buyer';
  return `<h1 class="h3 mb-3">${buyer ? 'My orders' : 'Sales'}</h1>${rows.length ? table(['Item', buyer ? 'Seller' : 'Buyer', 'Amount', 'Status', 'Action'], rows.map(o => {
    let act = '';
    if (buyer && o.status === 'pending_payment') act = `<form method="post" action="/orders/${o.id}/pay">${csrf(user)}${btn('Pay ' + money(o.amount), 'btn-sm btn-success')}</form>`;
    else if (buyer && o.status === 'shipped') act = `<form method="post" action="/orders/${o.id}/confirm">${csrf(user)}${btn('Confirm receipt', 'btn-sm btn-primary')}</form>`;
    else if (buyer && o.status === 'completed' && !o.reviewed) act = `<form class="d-flex gap-1 flex-wrap" method="post" action="/orders/${o.id}/review">${csrf(user)}<select class="form-select form-select-sm w-auto" name="rating" aria-label="Rating">${[5, 4, 3, 2, 1].map(n => `<option value="${n}">${n} &#9733;</option>`).join('')}</select><input class="form-control form-control-sm w-auto" name="comment" maxlength="500" placeholder="Comment" aria-label="Comment">${btn('Review', 'btn-sm btn-outline-primary')}</form>`;
    else if (!buyer && o.status === 'paid') act = `<form method="post" action="/orders/${o.id}/ship">${csrf(user)}${btn('Mark shipped', 'btn-sm btn-primary')}</form>`;
    return `<tr><td><a href="/auctions/${o.auction_id}">${escape(o.title)}</a></td><td>${escape(buyer ? o.seller : o.buyer)}</td><td>${money(o.amount)}${!buyer && o.fee ? `<div class="small text-secondary">fee ${money(o.fee)}</div>` : ''}</td><td>${statusBadge(o.status)}</td><td>${act}</td></tr>`; })) : empty('No orders yet.')}`;
}

export function wallet(user, balance, txs) {
  return `<h1 class="h3 mb-3">Wallet</h1><div class="row g-3"><div class="col-md-4"><div class="card shadow-sm"><div class="card-body"><p class="text-secondary mb-0">Balance (demo funds)</p><p class="display-6 fw-semibold mb-3">${money(balance)}</p>
<form method="post" action="/wallet/topup">${csrf(user)}${field('Add funds (USD)', 'amount', { type: 'number', attrs: 'min="0.01" max="5000" step="0.01"' })}${btn('Add funds', 'btn-primary w-100')}</form></div></div></div>
<div class="col-md-8"><h2 class="h5">Recent transactions</h2>${txs.length ? table(['Date', 'Type', 'Amount'], txs.map(t => `<tr><td>${when(t.created)}</td><td>${t.type}</td><td class="${t.amount < 0 ? 'text-danger' : 'text-success'}">${money(t.amount)}</td></tr>`)) : empty('No transactions yet.')}</div></div>`;
}

export function profile(me, user, rating) {
  return `<div class="row g-4"><div class="col-lg-6"><div class="card shadow-sm"><div class="card-body p-4"><h1 class="h4 mb-3">Profile</h1>
<p class="text-secondary">${escape(me.email)} &middot; ${me.role}${rating?.n ? ` &middot; rating ${rating.avg} (${rating.n})` : ''}</p>
<form method="post" action="/profile">${csrf(user)}${field('Name', 'name', { value: me.name, attrs: 'maxlength="80"' })}${field('Phone', 'phone', { value: me.phone ?? '', required: false, attrs: 'maxlength="20"' })}
<div class="mb-3"><label class="form-label" for="f-bio">About me</label><textarea class="form-control" id="f-bio" name="bio" maxlength="500" rows="3">${escape(me.bio ?? '')}</textarea></div>${btn('Save profile')}</form></div></div></div>
<div class="col-lg-6"><div class="card shadow-sm"><div class="card-body p-4"><h2 class="h4 mb-3">Change password</h2><form method="post" action="/profile/password">${csrf(user)}
${field('Current password', 'current', { type: 'password', attrs: 'autocomplete="current-password"' })}${field('New password', 'next', { type: 'password', attrs: 'minlength="10" autocomplete="new-password"' })}${btn('Change password', 'btn-outline-primary')}</form></div></div></div></div>`;
}

export function sellerPage(p) {
  return `<h1 class="h3">${escape(p.seller.name)}</h1><p class="text-secondary">${p.rating?.n ? `<span class="text-warning">${stars(Math.round(p.rating.avg))}</span> ${p.rating.avg} from ${p.rating.n} review(s)` : 'No reviews yet'}</p>${p.seller.bio ? `<p>${escape(p.seller.bio)}</p>` : ''}
<h2 class="h5 mt-4">Listings</h2>${p.auctions.length ? table(['Title', 'Status', 'Current'], p.auctions.map(a => `<tr><td><a href="/auctions/${a.id}">${escape(a.title)}</a></td><td>${statusBadge(a.status)}</td><td>${money(a.highest ?? a.opening)}</td></tr>`)) : empty('No listings.')}
<h2 class="h5 mt-4">Reviews</h2>${p.reviews.length ? `<ul class="list-group">${p.reviews.map(r => `<li class="list-group-item"><span class="text-warning">${stars(r.rating)}</span> ${escape(r.reviewer)}<div>${escape(r.comment)}</div></li>`).join('')}</ul>` : empty('No reviews yet.')}`;
}

export function adminDashboard({ stats: s, categories }) {
  const tile = (label, value, cls = '') => `<div class="col-6 col-md-3"><div class="card stat-tile shadow-sm"><div class="card-body"><div class="small text-secondary">${label}</div><div class="fs-3 fw-semibold ${cls}">${value}</div></div></div></div>`;
  return `<h1 class="h3 mb-3">Administration dashboard</h1><div class="row g-3 mb-4">
${tile('Users', s.users)}${tile('Sellers', s.sellers)}${tile('Buyers', s.buyers)}${tile('Open auctions', s.open, 'text-success')}
${tile('Closed auctions', s.closed)}${tile('Cancelled', s.cancelled)}${tile('Total bids', s.bids)}${tile('Open reports', s.openReports, s.openReports ? 'text-danger' : '')}
${tile('Sales volume', money(s.volume))}${tile('Platform fees', money(s.fees))}</div>
<h2 class="h5">Auctions by category</h2>${table(['Category', 'Auctions'], categories.map(c => `<tr><td>${escape(c.name)}</td><td>${c.auctions}</td></tr>`))}
<a class="btn btn-outline-primary" href="/admin/auctions">Moderate auctions</a>`;
}

export function adminUsers(rows, user, q) {
  return `<h1 class="h3 mb-3">Users</h1><form class="d-flex gap-2 mb-3" method="get"><input class="form-control" name="q" value="${escape(q)}" placeholder="Search name or email" aria-label="Search users">${btn('Search')}</form>
${table(['Name', 'Email', 'Role', 'Status', 'Auctions', 'Bids', ''], rows.map(u => `<tr><td>${escape(u.name)}</td><td>${escape(u.email)}</td><td>${u.role}</td><td>${statusBadge(u.status)}</td><td>${u.auctions}</td><td>${u.bids}</td><td class="text-end">${u.role === 'admin' ? '' : `<form method="post" action="/admin/users/${u.id}/${u.status === 'active' ? 'suspend' : 'reactivate'}">${csrf(user)}${btn(u.status === 'active' ? 'Suspend' : 'Reactivate', u.status === 'active' ? 'btn-sm btn-outline-danger' : 'btn-sm btn-outline-success')}</form>`}</td></tr>`))}`;
}

export function adminAuctions(rows, user) {
  return `<h1 class="h3 mb-3">Moderate auctions</h1>${table(['Title', 'Seller', 'Status', 'Bids', ''], rows.map(a => `<tr><td><a href="/auctions/${a.id}">${escape(a.title)}</a></td><td>${escape(a.seller)}</td><td>${statusBadge(a.status)}</td><td>${a.bid_count}</td><td class="text-end">${a.status === 'open' ? `<form method="post" action="/admin/auctions/${a.id}/remove">${csrf(user)}${btn('Remove', 'btn-sm btn-outline-danger')}</form>` : ''}</td></tr>`))}`;
}

export function adminReports(rows, user, status) {
  return `<h1 class="h3 mb-3">Reports</h1><ul class="nav nav-pills mb-3">${['open', 'dismissed', 'actioned'].map(s => `<li class="nav-item"><a class="nav-link ${s === status ? 'active' : ''}" href="/admin/reports?status=${s}">${s}</a></li>`).join('')}</ul>
${rows.length ? table(['Auction', 'Reporter', 'Reason', 'Date', ''], rows.map(r => `<tr><td><a href="/auctions/${r.auction_id}">${escape(r.title)}</a></td><td>${escape(r.reporter)}</td><td>${escape(r.reason)}</td><td>${when(r.created)}</td><td class="text-end text-nowrap">${r.status === 'open' ? `<form class="d-inline" method="post" action="/admin/reports/${r.id}/dismiss">${csrf(user)}${btn('Dismiss', 'btn-sm btn-outline-secondary')}</form> <form class="d-inline" method="post" action="/admin/reports/${r.id}/remove">${csrf(user)}${btn('Remove listing', 'btn-sm btn-danger')}</form>` : ''}</td></tr>`)) : empty('No reports in this state.')}`;
}

export function adminCategories(rows, user) {
  return `<h1 class="h3 mb-3">Categories</h1><form class="d-flex gap-2 mb-3" method="post" action="/admin/categories">${csrf(user)}<input class="form-control" name="name" maxlength="40" required placeholder="New category name" aria-label="New category">${btn('Add')}</form>
${table(['Name', 'Rename'], rows.map(c => `<tr><td>${escape(c.name)}</td><td><form class="d-flex gap-2" method="post" action="/admin/categories/${c.id}/rename">${csrf(user)}<input class="form-control form-control-sm" name="name" maxlength="40" required aria-label="New name for ${escape(c.name)}">${btn('Rename', 'btn-sm btn-outline-primary')}</form></td></tr>`))}`;
}

export function adminAudit(rows) {
  return `<h1 class="h3 mb-3">Audit log</h1>${table(['Time', 'Actor', 'Action', 'Target'], rows.map(r => `<tr><td>${when(r.created)}</td><td>${escape(r.actor ?? 'system')}</td><td>${escape(r.action)}</td><td>${escape(r.target)}</td></tr>`), 'table-sm')}`;
}

export const errorPage = (message, status) => `<div class="text-center py-5"><h1 class="display-5">${status}</h1><p class="lead">${escape(message)}</p><a class="btn btn-primary" href="/">Back to auctions</a></div>`;
