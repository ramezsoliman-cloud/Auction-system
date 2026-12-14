// Live auction page: countdown timer plus lightweight polling of /auctions/:id/state.
const me = document.currentScript.dataset;
const countdown = document.getElementById('countdown');
let ends = Number(me.ends), highest = Number(me.highest);
const input = document.querySelector('input[name="amount"]');
let navigating = false;
document.addEventListener('submit', () => { navigating = true; });
function tick() {
  if (!countdown) return;
  const left = Math.max(0, ends - Date.now()), s = Math.floor(left / 1000);
  const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
  countdown.textContent = left === 0 ? 'Ended' : (d ? d + 'd ' : '') + (d || h ? h + 'h ' : '') + m + 'm ' + (s % 60) + 's';
}
async function poll() {
  if (document.hidden || navigating || input?.value) return;
  try {
    const res = await fetch('/auctions/' + me.id + '/state', { cache: 'no-store' });
    if (!res.ok) return;
    const next = await res.json();
    ends = next.ends;
    if (navigating || input?.value) return;
    if (next.status !== 'open' || (next.highest ?? 0) !== highest) location.reload();
  } catch { /* retry on the next poll */ }
}
tick(); setInterval(tick, 1000); setInterval(poll, 3000);
