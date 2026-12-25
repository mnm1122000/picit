// Join test, run inside tools/bench.html (dev only): joinTest(5, 'block') or joinTest(5, 'swallow').
// First n normal rooms, then two rooms where one relay is blocked, or takes messages and drops them.
window.joinTest = (n, bad) => {
  const sl = (ms) => new Promise((r) => setTimeout(r, ms)), res = window.res = [];
  let mode = '';
  document.querySelector('#auto').checked = false;
  setInterval(() => {
    if (!mode) return;
    for (const f of document.querySelectorAll('iframe')) {
      const w = f.contentWindow;
      try {
        if (!w || w.__pw || w.location.href === 'about:blank') continue;
        w.__pw = 1;
        const O = w.WebSocket, m = mode;
        w.WebSocket = new w.Proxy(O, { construct(t, a) {
          if (!String(a[0]).includes('broker.emqx.io')) return new t(...a);
          if (m === 'block') return new t('wss://localhost:1/x', a[1]);
          const s = new t(...a), send = s.send.bind(s);
          s.send = (d) => { if ((new Uint8Array(d.buffer || d)[0] >> 4) !== 3) send(d); };
          return s;
        } });
      } catch (_) { /* not loaded yet */ }
    }
  }, 1);
  const room = async () => {
    document.querySelector('#reset').click(); await sl(1000);
    const D = () => document.querySelector('#host').contentWindow.document;
    for (let i = 0; i < 80 && !D().querySelector('[data-act=doCreate]'); i++) await sl(100);
    D().querySelector('#nameIn').value = 'Host'; D().querySelector('[data-act=doCreate]').click();
    const t0 = performance.now(), want = Number(document.querySelector('#n').value); let ok = 0;
    while (performance.now() - t0 < 30000 && ok < want) { await sl(150); ok = [...document.querySelectorAll('#players iframe')].filter((f) => f.contentWindow.__picit?.App.view).length; }
    res.push(`${mode || 'normal'} ${ok}/${want} ${((performance.now() - t0) / 1000).toFixed(1)}s`);
  };
  return (async () => { for (let i = 0; i < n + 2; i++) { mode = i < n ? '' : bad; await room(); } res.push('DONE'); })();
};
