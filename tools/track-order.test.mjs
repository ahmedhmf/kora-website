import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const script=readFileSync(new URL('../public/track-order.js',import.meta.url),'utf8');
const token='a'.repeat(43);
function run(fragment, fail=false){
  const events=[], message={textContent:''}, store=new Map([['kora.checkout.pending.v1','original']]);
  runInNewContext(script,{
    location:{hash:fragment,pathname:'/track-order.html',replace:path=>events.push(['redirect',path])},
    history:{replaceState:(_state,_title,path)=>events.push(['strip',path])},
    document:{getElementById:()=>message},
    sessionStorage:{setItem:(key,value)=>{events.push(['store',key]);if(fail)throw Error('disabled');store.set(key,value);}},
    localStorage:{setItem:(key,value)=>events.push(['locale',key,value])}
  });
  return {events,message,store};
}
test('fragment is removed before temporary handoff, Arabic locale and clean navigation',()=>{
  const {events,store}=run('#ar.'+token);
  assert.deepEqual(events,[['strip','/track-order.html'],['store','kora.checkout.recovery.v1'],['locale','kora.store.locale','ar'],['redirect','/order']]);
  assert.equal(JSON.parse(store.get('kora.checkout.recovery.v1')).token,token);
  assert.equal(store.get('kora.checkout.pending.v1'),'original');
});
test('malformed token is stripped, not stored or redirected',()=>{
  const {events,message}=run('#en.invalid');
  assert.deepEqual(events,[['strip','/track-order.html']]);
  assert.match(message.textContent,/Invalid tracking link/);
});
test('blocked storage fails without redirect',()=>{
  const {events,message}=run('#en.'+token,true);
  assert.equal(events.some(([kind])=>kind==='redirect'),false);
  assert.match(message.textContent,/Enable browser session storage/);
});
