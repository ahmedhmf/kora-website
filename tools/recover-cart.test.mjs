import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const script=readFileSync(new URL('../public/recover-cart.js',import.meta.url),'utf8'), token='a'.repeat(43);
function run(fragment,fail=false){
 const events=[], message={textContent:''}, store=new Map();
 runInNewContext(script,{location:{hash:fragment,pathname:'/recover-cart.html',replace:path=>events.push(['redirect',path])},history:{replaceState:(_s,_t,path)=>events.push(['strip',path])},document:{getElementById:()=>message},sessionStorage:{setItem:(k,v)=>{if(fail)throw Error();events.push(['store',k]);store.set(k,v);}},localStorage:{setItem:(k,v)=>events.push(['locale',k,v])}});
 return {events,message,store};
}
test('remove fragment before temporary handoff, preserve Arabic and explicit stop action',()=>{
 const {events,store}=run('#ar.stop.'+token);
 assert.deepEqual(events,[['strip','/recover-cart.html'],['store','kora.cart.recovery.handoff.v1'],['locale','kora.store.locale','ar'],['redirect','/recover-cart']]);
 assert.equal(JSON.parse(store.get('kora.cart.recovery.handoff.v1')).action,'stop');
});
test('invalid links and blocked storage do not redirect',()=>{
 for(const r of [run('#en.restore.invalid'),run('#en.restore.'+token,true)])assert.equal(r.events.some(e=>e[0]==='redirect'),false);
});
