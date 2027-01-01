/* Optional 4-digit PIN. It keeps people who borrow the phone out of the app.
   It is a screen lock, not encryption: the saved data itself is not scrambled. */
(() => {
  const KEY = 'amm-lock', AWAY = 60000, root = document.documentElement;
  const get = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
  const put = v => localStorage.setItem(KEY, JSON.stringify(v));
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  const hash = async (pin, salt) => {
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 200000 }, k, 256));
  };

  const css = document.createElement('style');
  css.textContent = `
html.locked body>*:not(#lock){visibility:hidden!important}
#lock{width:100%;height:100%;max-width:none;max-height:none;margin:0;border-radius:0;padding:max(24px,env(safe-area-inset-top)) 20px 24px;background:var(--pink);color:var(--ink);overflow:auto}
#lock[open]{display:grid;place-items:center}#lock>div{width:100%;max-width:300px;text-align:center}
#lock img{width:84px;height:84px;border-radius:24px}#lock h2{font-size:24px;margin:10px 0 4px}#lock p{min-height:3em;font-size:15px;line-height:1.5}
#lock .dots{display:flex;justify-content:center;gap:14px;margin:8px 0 20px}#lock .dots svg{width:30px;fill:transparent;stroke:var(--red);stroke-width:2.2;stroke-linejoin:round}#lock .dots .on{fill:var(--red)}
#lock .pad{display:grid;grid-template-columns:repeat(3,72px);justify-content:space-between;gap:12px 0}#lock .pad button{width:72px;height:72px;border-radius:50%;background:var(--bg);font-size:26px;font-weight:800;touch-action:manipulation}#lock .pad button:active{background:var(--red);color:var(--on)}#lock .pad .txt{background:none;font-size:15px}#lock .pad .txt:active{background:none;color:inherit}
#lock .low{margin-top:16px;font-weight:700;font-size:15px;text-decoration:underline;padding:0 12px}`;
  document.head.append(css);

  const HEART = '<path d="M12 20.5C5 15.5 2.5 12.3 2.5 8.7c0-3 2.300-5 4.800-5 2 0 3.700 1.100 4.700 3 1-1.900 2.700-3 4.700-3 2.500 0 4.800 2 4.800 5 0 3.600-2.500 6.800-9.500 11.800z"/>';
  let box, mode = '', typed = '', first = '', busy = false, erase = 0, timer = 0;
  const q = s => box.querySelector(s);
  const dots = () => { q('.dots').innerHTML = [0, 1, 2, 3].map(i => `<svg viewBox="0 0 24 24" aria-hidden="true" class="${i < typed.length ? 'on' : ''}">${HEART}</svg>`).join(''); };
  const say = (h, p) => { if (h) q('h2').textContent = h; q('p').textContent = p || ''; typed = ''; dots(); };
  const HEAD = { unlock: ['Hi, enter your PIN', ''], set: ['Choose a PIN', 'Pick 4 digits. Save a backup first: a forgotten PIN cannot be recovered.'], change: ['Enter your current PIN', ''], off: ['Enter your PIN', 'This turns the PIN off.'] };

  function build() {
    box = document.createElement('dialog'); box.id = 'lock'; box.setAttribute('aria-labelledby', 'lockh');
    box.innerHTML = `<div><img src="icons/icon-192.png" alt=""><h2 id="lockh"></h2><p role="status"></p><div class="dots" aria-hidden="true"></div><div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" data-n="${n}">${n}</button>`).join('')}<button type="button" class="txt" data-x="cancel">Cancel</button><button type="button" data-n="0">0</button><button type="button" class="txt" data-x="del">Delete</button></div><button type="button" class="low" data-x="forgot">Forgot PIN?</button></div>`;
    document.body.append(box);
    box.addEventListener('click', e => {
      e.stopPropagation();
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.n) digit(b.dataset.n);
      else if (b.dataset.x === 'del') { typed = typed.slice(0, -1); dots(); }
      else if (b.dataset.x === 'cancel') shut();
      else forgot();
    });
    box.addEventListener('keydown', e => {
      if (/^\d$/.test(e.key)) { e.preventDefault(); digit(e.key); }
      else if (e.key === 'Backspace') { typed = typed.slice(0, -1); dots(); }
    });
    box.addEventListener('cancel', e => { if (mode === 'unlock') e.preventDefault(); });
    box.addEventListener('close', () => { if (root.classList.contains('locked')) box.showModal(); });
  }
  function show(m) {
    if (!box) build();
    mode = m; first = ''; erase = 0; busy = false;
    q('[data-x=cancel]').style.visibility = m === 'unlock' ? 'hidden' : '';
    q('[data-x=forgot]').hidden = m !== 'unlock'; q('[data-x=forgot]').textContent = 'Forgot PIN?';
    say(...HEAD[m]);
    if (!box.open) box.showModal();
    if (m === 'unlock') waiting();
  }
  function shut() { root.classList.remove('locked'); mode = ''; clearTimeout(timer); if (box.open) box.close(); const s = document.getElementById('pinsec'); if (s) s.outerHTML = section(); }
  /* five wrong tries, then a pause that doubles each time */
  function waiting() {
    clearTimeout(timer);
    const left = Math.ceil(((get()?.until || 0) - Date.now()) / 1000);
    if (left <= 0) { if (busy === 'wait') { busy = false; say('', 'Try again now.'); } return false; }
    busy = 'wait'; typed = ''; dots(); q('p').textContent = `Too many tries. Wait ${left} second${left > 1 ? 's' : ''}.`;
    timer = setTimeout(waiting, 1000); return true;
  }
  async function right(pin) {
    const v = get(); if (!v) return true;
    if (await hash(pin, v.s) === v.h) { put({ s: v.s, h: v.h }); return true; }
    const n = (v.n || 0) + 1; put({ ...v, n, until: n >= 5 ? Date.now() + Math.min(3600, 30 * 2 ** (n - 5)) * 1000 : 0 });
    return false;
  }
  async function digit(d) {
    if (busy || typed.length > 3) return;
    typed += d; dots(); if (typed.length < 4) return;
    busy = true; const pin = typed;
    try {
      if (mode === 'set') {
        if (!first) { first = pin; say('Enter it again', 'Just to make sure.'); }
        else if (first !== pin) { first = ''; say('Choose a PIN', 'Those did not match. Start again.'); }
        else { const s = hex(crypto.getRandomValues(new Uint8Array(16))); put({ s, h: await hash(pin, s) }); shut(); }
      } else if (await right(pin)) {
        if (mode === 'change') { mode = 'set'; first = ''; say('Choose a new PIN', 'Pick 4 digits.'); }
        else { if (mode === 'off') localStorage.removeItem(KEY); shut(); }
      } else if (!waiting()) { say('', 'That PIN is not right. Try again.'); navigator.vibrate?.(80); }
    } catch { say('', 'PIN is not available in this browser.'); }
    if (busy === true) busy = false;
  }
  function forgot() {
    const b = q('[data-x=forgot]');
    if (!erase) { erase = 1; q('p').textContent = 'The only way in is to erase this app\'s data on this phone, then restore your backup.'; b.textContent = 'Erase everything here'; }
    else if (erase === 1) { erase = 2; q('p').textContent = 'This cannot be undone. Without a backup, your figures are gone.'; b.textContent = 'Yes, erase it all'; }
    else { Object.keys(localStorage).filter(k => k.startsWith('amm:') || k === KEY).forEach(k => localStorage.removeItem(k)); location.reload(); }
  }
  const section = () => `<section id="pinsec"><h2>PIN lock</h2><p class="s">${get() ? 'On. The app asks for your PIN when you open it, or after a minute away.' : 'Ask for a 4-digit PIN when the app opens.'}</p><div class="quick">${get() ? '<button class="ghost" data-pin="now">Lock now</button><button class="ghost" data-pin="change">Change PIN</button><button class="ghost" data-pin="off">Turn off</button>' : '<button class="ghost" data-pin="set">Set a PIN</button>'}</div></section>`;
  const lock = () => { root.classList.add('locked'); show('unlock'); };
  window.ammLock = { section };

  if (get()) root.classList.add('locked');
  addEventListener('DOMContentLoaded', () => {
    if (get()) lock();
    document.addEventListener('click', e => { const p = e.target.closest?.('[data-pin]')?.dataset.pin; if (p === 'now') lock(); else if (p) show(p); });
  });
  let gone = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) gone = Date.now();
    else if (gone && get() && mode !== 'unlock' && Date.now() - gone > AWAY) lock();
  });
})();
