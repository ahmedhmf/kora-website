// No analytics or third-party resources. Remove the fragment before entering the SPA.
(() => {
  const match = /^#(en|ar)\.(restore|stop)\.([A-Za-z0-9_-]{43})$/.exec(location.hash);
  history.replaceState(null, '', location.pathname);
  const message = document.getElementById('message');
  if (!match) { message.textContent = 'Invalid cart link. / رابط السلة غير صالح.'; return; }
  try {
    sessionStorage.setItem('kora.cart.recovery.handoff.v1', JSON.stringify({action:match[2],token:match[3],expiresAt:Date.now()+15*60*1000}));
    try { localStorage.setItem('kora.store.locale', match[1]); } catch {}
    location.replace('/recover-cart');
  } catch { message.textContent = 'Enable session storage and reopen your email. / فعّل تخزين المتصفح وأعد فتح البريد.'; }
})();
