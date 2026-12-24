import {DOCUMENT,isPlatformBrowser} from '@angular/common';
import {Component,Injectable,PLATFORM_ID,inject,input,signal,viewChild} from '@angular/core';
import {firstValueFrom,timeout} from 'rxjs';
import {StorefrontApi} from './storefront-api';
import {StorefrontCart} from './storefront-cart';
import {StorefrontLanguage} from './storefront-language';
import {CheckoutChallenge} from './checkout-challenge';

const KEY='kora.cart.reminder.v1';
export const validReminderToken=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9_-]{43}$/.test(v);
@Injectable({providedIn:'root'})
export class CartReminderCredential{
 private doc=inject(DOCUMENT);
 private browser=isPlatformBrowser(inject(PLATFORM_ID));
 private value=signal<{token:string;expiresAt:number}|null>(null);
 constructor(){if(this.browser)try{const v=JSON.parse(this.doc.defaultView!.localStorage.getItem(KEY)||'null');if(validReminderToken(v?.token)&&v.expiresAt>Date.now())this.value.set(v);}catch{}}
 token(){const v=this.value();return v&&v.expiresAt>Date.now()?v.token:null;}
 remember(token:string){if(!validReminderToken(token))return;const v={token,expiresAt:Date.now()+7*86400000};this.value.set(v);if(this.browser)try{this.doc.defaultView!.localStorage.setItem(KEY,JSON.stringify(v));}catch{}}
 clear(){this.value.set(null);if(this.browser)try{this.doc.defaultView!.localStorage.removeItem(KEY);}catch{}}
}
@Component({
 selector:'app-cart-reminder-panel',imports:[CheckoutChallenge],
 template:`
 <section class="reminder" [attr.dir]="lang.direction()">
 @if(credential.token()){
   <strong>{{lang.pick('Cart reminder requested','تم طلب تذكير بالسلة')}}</strong>
   <p>{{lang.pick('If eligible, you will receive one reminder in about two hours.','إذا كان الطلب مؤهلاً، سيصلك تذكير واحد بعد حوالي ساعتين.')}}</p>
   <button type="button" [disabled]="busy()" (click)="stop()">{{lang.pick('Stop cart reminders','إيقاف تذكيرات السلة')}}</button>
 } @else {
   <button type="button" class="heading" (click)="open.set(!open())" [attr.aria-expanded]="open()">{{lang.pick('Not ready? Email me my cart','لست مستعداً؟ أرسل سلتي بالبريد')}}</button>
   @if(open()){
     <label>{{lang.pick('Email address','البريد الإلكتروني')}}<input type="email" autocomplete="email" maxlength="254" [value]="email() ?? initialEmail()" (input)="email.set($any($event.target).value)" [disabled]="busy()"></label>
     <label class="consent"><input type="checkbox" [checked]="consent()" (change)="consent.set($any($event.target).checked);verification.set('')" [disabled]="busy()"><span>{{lang.pick('I agree to receive one email reminder about this cart. Prices and stock can change.','أوافق على تلقي تذكير واحد بالبريد عن هذه السلة. قد تتغير الأسعار والكميات المتاحة.')}}</span></label>
     @if(consent()){<app-checkout-challenge (token)="verification.set($event)" />}
     <button type="button" class="save" [disabled]="busy()||!consent()||!verification()||!validEmail()" (click)="save()">{{lang.pick('Save my cart','احفظ سلتي')}}</button>
   }
 }
 @if(message()){<p role="status">{{message()}}</p>}
 </section>`,
 styles:[`
 :host{display:block;width:100%;margin-block:1rem}
 .reminder{padding:1rem;border:1px solid #444;border-radius:10px;display:grid;gap:.8rem;text-align:start;overflow-wrap:anywhere}
 p{margin:0;font-size:.88rem;line-height:1.55}label{display:grid;gap:.4rem;font-size:.9rem}
 input[type=email]{background:transparent;color:inherit;border:1px solid #777;border-radius:5px;padding:.65rem;min-width:0;width:100%;box-sizing:border-box;font:inherit}
 .consent{display:flex;align-items:flex-start;gap:.6rem;line-height:1.5}.consent input{margin-top:.25rem;accent-color:#ff0006}
 button{background:transparent;color:inherit;font:inherit;border:1px solid #777;border-radius:5px;padding:.7rem;cursor:pointer;text-align:start}
 .heading{font-weight:700;border:0;padding:0}.save{background:#d90006;color:white;text-align:center;border-color:#d90006;font-weight:700}button:disabled{opacity:.5;cursor:not-allowed}
 `]
})
export class CartReminderPanel{
 readonly lang=inject(StorefrontLanguage);readonly credential=inject(CartReminderCredential);
 private api=inject(StorefrontApi);private cart=inject(StorefrontCart);
 readonly initialEmail=input('');readonly open=signal(false);readonly email=signal<string|null>(null);
 readonly consent=signal(false);readonly verification=signal('');readonly busy=signal(false);readonly message=signal('');
 private challenge=viewChild(CheckoutChallenge);
 validEmail(){return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((this.email()??this.initialEmail()).trim());}
 async save(){
  if(this.busy()||!this.consent()||!this.verification()||!this.validEmail()||this.credential.token())return;
  this.busy.set(true);this.message.set('');
  try{
   const r=await firstValueFrom(this.api.saveCartReminder({email:(this.email()??this.initialEmail()).trim(),items:this.cart.quoteItems(),locale:this.lang.locale(),consent:true,turnstileToken:this.verification()}).pipe(timeout(12000)));
   if(!r.accepted||!validReminderToken(r.manageToken))throw Error();
   this.credential.remember(r.manageToken);this.email.set(null);this.consent.set(false);this.open.set(false);
  }catch{this.message.set(this.lang.pick('Unable to request reminder. Check your cart and try again.','تعذر طلب التذكير. راجع السلة وحاول مرة أخرى.'));void this.challenge()?.load();}
  finally{this.verification.set('');this.busy.set(false);}
 }
 async stop(){
  const token=this.credential.token();if(!token||this.busy())return;
  this.busy.set(true);this.message.set('');
  try{await firstValueFrom(this.api.stopCartReminder(token).pipe(timeout(12000)));if(this.credential.token()===token)this.credential.clear();this.message.set(this.lang.pick('Stop request recorded.','تم تسجيل طلب الإيقاف.'));}
  catch{this.message.set(this.lang.pick('Unable to stop reminders. Please try again.','تعذر إيقاف التذكيرات. حاول مرة أخرى.'));}
  finally{this.busy.set(false);}
 }
}
