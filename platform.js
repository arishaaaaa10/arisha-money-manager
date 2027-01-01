/* Runs the app outside Claude: saves in this browser (localStorage) and downloads files directly.
   It offers the same three helpers the app asks for: db, user and downloads. */
(() => {
  const P = 'amm:';
  const listeners = new Set();
  const read = () => Object.keys(localStorage).filter(k => k.startsWith(P)).flatMap(k => {
    try { const v = JSON.parse(localStorage.getItem(k)); return [{ id: k.slice(P.length), data: () => v }]; } catch { return []; }
  });
  const tell = () => listeners.forEach(f => f({ docs: read(), metadata: { fromCache: false } }));
  const db = {
    collection: () => ({
      onSnapshot(f) { listeners.add(f); setTimeout(tell, 0); return () => listeners.delete(f); },
      doc: id => ({ async set(v) { localStorage.setItem(P + id, JSON.stringify(v)); tell(); } }),
    }),
  };
  addEventListener('storage', e => { if (!e.key || e.key.startsWith(P)) tell(); });

  const TYPES = { pdf: 'application/pdf', json: 'application/json' };
  const iOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const downloads = {
    async save({ filename, data }) {
      const type = TYPES[filename.split('.').pop()] || 'application/octet-stream';
      const file = new File([data], filename, { type });
      if (iOS && navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file] }); return { status: 'saved' }; }
        catch (e) { if (e.name === 'AbortError') throw { code: 'declined' }; }
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file); a.download = filename;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      return { status: 'saved' };
    },
  };
  const all = { db, user: { id: async () => 'me' }, downloads };
  window.claude = { use: async n => all[n] || null };

  navigator.storage?.persist?.().catch(() => {});
  if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
})();
