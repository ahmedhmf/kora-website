// No third-party scripts. Remove the secret before navigating to the app.
(() => {
 const m = /^#(register|reset)\.(en|ar)\.([A-Za-z0-9_-]{43})$/.exec(location.hash);
 history.replaceState(null, '', location.pathname);
 const message=document.getElementById('message');
 if(!m){message.textContent='Invalid account link. Request a new link. / رابط الحساب غير صالح. اطلب رابطاً جديداً.';return;}
 try{sessionStorage.setItem('kora.account.challenge.v1',m.slice(1).join('.'));location.replace('/account');}
 catch{message.textContent='Enable session storage and reopen the email link. / فعّل تخزين الجلسة وأعد فتح رابط البريد.';}
})();
