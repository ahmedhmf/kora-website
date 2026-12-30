(() => {
 const m=/^#(en|ar)\.([A-Za-z0-9_-]{43})$/.exec(location.hash);
 history.replaceState(null,'',location.pathname);
 const message=document.getElementById('message');
 if(!m){message.textContent='Invalid support link. / رابط الدعم غير صالح.';return;}
 try{sessionStorage.setItem('kora.support.link.v1',m.slice(1).join('.'));location.replace('/support');}
 catch{message.textContent='Enable session storage and reopen the email link. / فعّل تخزين الجلسة وأعد فتح رابط البريد.';}
})();
