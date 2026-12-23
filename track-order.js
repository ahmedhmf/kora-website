// This page never loads analytics or third-party resources. The fragment is not sent to the server.
(() => {
  const match = /^#(en|ar)\.([A-Za-z0-9_-]{43})$/.exec(location.hash);
  history.replaceState(null, '', location.pathname);
  const message = document.getElementById('message');
  if (!match) {
    message.textContent = 'Invalid tracking link. Please reopen your order email. / رابط التتبع غير صالح. افتح رسالة الطلب مرة أخرى.';
    return;
  }
  try {
    // Separate from the original checkout credential; the API determines the true expiry.
    sessionStorage.setItem('kora.checkout.recovery.v1', JSON.stringify({
      token: match[2], expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(), readOnly: true
    }));
    try { localStorage.setItem('kora.store.locale', match[1]); } catch {}
    location.replace('/order');
  } catch {
    message.textContent = 'Enable browser session storage, then reopen your order email. / فعّل تخزين المتصفح ثم افتح رسالة الطلب مرة أخرى.';
  }
})();
