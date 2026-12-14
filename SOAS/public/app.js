// Site-wide behaviour: refresh the unread-notification badge periodically for signed-in users.
const badge = document.getElementById('unread');
if (document.querySelector('form[action="/logout"]')) {
  setInterval(async () => {
    if (document.hidden) return;
    try {
      const res = await fetch('/api/notifications/unread', { cache: 'no-store' });
      if (!res.ok) return;
      const { unread } = await res.json();
      const el = document.getElementById('unread');
      if (el) { el.textContent = unread; el.hidden = !unread; }
    } catch { /* ignore */ }
  }, 15000);
}
