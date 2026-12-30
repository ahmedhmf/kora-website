import {DOCUMENT,isPlatformBrowser} from '@angular/common';
import {Component,PLATFORM_ID,inject,signal,effect} from '@angular/core';
import {Router,RouterLink} from '@angular/router';
import {firstValueFrom,timeout} from 'rxjs';
import {StorefrontApi} from './storefront-api';
import {StorefrontLanguage} from './storefront-language';
import {StorefrontCart} from './storefront-cart';
import {StorefrontSeo} from './storefront-seo';
import {CheckoutSession} from './checkout-session';
import {CartReminderCredential,validReminderToken} from './cart-reminder';
import {CartLine} from './storefront.models';

@Component({selector:'app-cart-recovery-page',imports:[RouterLink],template:`
<section class="recovery" [attr.dir]="lang.direction()">
 <h1>{{action()==='stop'?lang.pick('Stop cart reminders','إيقاف تذكيرات السلة'):lang.pick('Your saved cart','سلتك المحفوظة')}}</h1>
 @if(loading()){<p role="status">{{lang.pick('Checking your link…','جارٍ التحقق من الرابط…')}}</p>}
 @else if(error()){<p role="alert">{{lang.pick('This link is unavailable or expired. You can reopen your email or continue shopping.','هذا الرابط غير متاح أو منتهي الصلاحية. يمكنك إعادة فتح البريد أو متابعة التسوق.')}}</p>}
 @else if(stopped()){<p role="status">{{lang.pick('Your stop request has been recorded.','تم تسجيل طلب إيقاف التذكيرات.')}}</p>}
 @else if(action()==='stop'){<p>{{lang.pick('Confirm that you want to stop future cart reminder emails.','أكد رغبتك في إيقاف رسائل تذكير السلة مستقبلاً.')}}</p><button [disabled]="busy()" (click)="stop()">{{lang.pick('Confirm stop','تأكيد الإيقاف')}}</button>}
 @else if(items().length){<p>{{lang.pick('Your saved cart contains','تحتوي سلتك المحفوظة على')}} {{count()}} {{lang.pick('items. Prices and stock will be checked again.','قطعة. سيتم التحقق من الأسعار والكميات مرة أخرى.')}}</p>
 @if(session.uncertain()){<p>{{lang.pick('Resolve your pending order before replacing the cart.','راجع طلبك المعلق قبل استبدال السلة.')}}</p><a routerLink="/checkout">{{lang.pick('Review pending order','مراجعة الطلب المعلق')}}</a>}
 @else {<button (click)="restore()">{{cart.count()?lang.pick('Replace my current cart','استبدال سلتي الحالية'):lang.pick('Restore my cart','استعادة سلتي')}}</button>}}
 <a [routerLink]="lang.shopPath()">{{lang.pick('Continue shopping','متابعة التسوق')}}</a>
</section>`,styles:[`:host{display:block}.recovery{max-width:560px;margin:3rem auto;padding:1.5rem;display:grid;gap:1.3rem;text-align:start}h1{font-size:clamp(1.8rem,5vw,3rem);margin:0}p{line-height:1.65;margin:0}button{background:#d90006;color:#fff;border:0;border-radius:4px;padding:1rem;font:inherit;font-weight:bold;cursor:pointer}a{color:inherit;text-decoration:underline}button:disabled{opacity:.5}`]})
export class CartRecoveryPage{
 readonly lang=inject(StorefrontLanguage);readonly cart=inject(StorefrontCart);readonly session=inject(CheckoutSession);
 private api=inject(StorefrontApi);private router=inject(Router);private credential=inject(CartReminderCredential);private seo=inject(StorefrontSeo);
 readonly action=signal<'restore'|'stop'>('restore');readonly items=signal<CartLine[]>([]);
 readonly loading=signal(true);readonly error=signal(false);readonly busy=signal(false);readonly stopped=signal(false);
 private token='';
 constructor(){
  effect(()=>this.seo.update(this.lang.pick('Saved cart | KORA','السلة المحفوظة | كورا'),'',false));
  const doc=inject(DOCUMENT);
  if(!isPlatformBrowser(inject(PLATFORM_ID)))return;
  try{
   const storage=doc.defaultView!.sessionStorage;
   const data=JSON.parse(storage.getItem('kora.cart.recovery.handoff.v1')||'null');
   storage.removeItem('kora.cart.recovery.handoff.v1');
   if(!validReminderToken(data?.token)||!(data.expiresAt>Date.now())||!['restore','stop'].includes(data.action))throw Error();
   this.token=data.token;this.action.set(data.action);
   if(data.action==='restore')void this.load();else this.loading.set(false);
  }catch{this.error.set(true);this.loading.set(false);}
 }
 count(){return this.items().reduce((sum,item)=>sum+item.quantity,0);}
 private async load(){try{const r=await firstValueFrom(this.api.recoverCart(this.token).pipe(timeout(12000)));if(!Array.isArray(r.items)||!r.items.length)throw Error();this.items.set(r.items);}catch{this.error.set(true);}finally{this.loading.set(false);}}
 restore(){if(this.session.uncertain()||!this.cart.restoreSaved(this.items())){this.error.set(true);return;}this.credential.remember(this.token);void this.router.navigate(['/cart']);}
 async stop(){if(this.busy()||!this.token)return;this.busy.set(true);try{await firstValueFrom(this.api.stopCartReminder(this.token).pipe(timeout(12000)));if(this.credential.token()===this.token)this.credential.clear();this.stopped.set(true);}catch{this.error.set(true);}finally{this.busy.set(false);}}
}
