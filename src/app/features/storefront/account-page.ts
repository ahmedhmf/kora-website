import {CommonModule} from '@angular/common';
import {afterNextRender,Component,effect,inject,signal,viewChild} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {HttpErrorResponse} from '@angular/common/http';
import {CustomerAccountApi,CustomerAddress,CustomerOrder} from './customer-account-api';
import {StorefrontLanguage} from './storefront-language';
import {StorefrontSeo} from './storefront-seo';
import {CheckoutChallenge} from './checkout-challenge';
import {CheckoutSession} from './checkout-session';
import {ReturnRequestPanel} from './return-request-panel';
import {ShippingRegionLabel,TrackingResponse} from './storefront.models';
import {formatEgp} from './storefront-format';
@Component({selector:'app-account-page',imports:[CommonModule,FormsModule,RouterLink,CheckoutChallenge,ReturnRequestPanel],templateUrl:'./account-page.html',styleUrl:'./account-page.scss'})
export class AccountPage{
 readonly api=inject(CustomerAccountApi);readonly lang=inject(StorefrontLanguage);readonly checkout=inject(CheckoutSession);private seo=inject(StorefrontSeo);
 readonly mode=signal<'login'|'register'|'reset'|'complete'>('login');readonly busy=signal(false);readonly message=signal('');readonly error=signal('');readonly challenge=signal('');readonly widget=viewChild(CheckoutChallenge);
 email='';password='';name='';phone='';private linkToken='';kind:'register'|'reset'='register';
 readonly orders=signal<CustomerOrder[]>([]);readonly next=signal<number|null>(null);readonly addresses=signal<CustomerAddress[]>([]);readonly regions=signal<ShippingRegionLabel[]>([]);readonly selected=signal<{id:number;order:TrackingResponse}|null>(null);readonly editing=signal(false);draft:Partial<CustomerAddress>={};
 constructor(){
  effect(()=>this.seo.update(this.lang.pick('My account | KORA','حسابي | كورا'),' ',false));
  afterNextRender(async()=>{try{const raw=sessionStorage.getItem('kora.account.challenge.v1');sessionStorage.removeItem('kora.account.challenge.v1');const m=raw?.match(/^(register|reset)\.(en|ar)\.([A-Za-z0-9_-]{43})$/);if(m){this.kind=m[1] as typeof this.kind;this.lang.set(m[2] as 'en'|'ar');this.linkToken=m[3];this.mode.set('complete');}}catch{}await this.api.ensure(true);if(this.api.profile()&&this.mode()!=='complete')await this.run(()=>this.refresh());});
 }
 t(en:string,ar:string){return this.lang.pick(en,ar);}
 money(n:number){return formatEgp(n,this.lang.locale());}
 status(s:string|null){const labels:Record<string,[string,string]>={confirmed:['Confirmed','مؤكد'],awaiting_payment:['Awaiting payment','بانتظار الدفع'],cancelled:['Cancelled','ملغى'],expired:['Expired','منتهي'],fulfilled:['Fulfilled','مكتمل'],packed:['Packed','تم التجهيز'],dispatched:['Dispatched','تم الشحن'],out_for_delivery:['Out for delivery','قيد التوصيل'],delivered:['Delivered','تم التسليم'],returned:['Returned','مرتجع'],pending:['Pending','قيد الانتظار'],paid:['Paid','مدفوع'],unpaid:['Unpaid','غير مدفوع'],refunded:['Refunded','تم رد المبلغ'],partially_refunded:['Partially refunded','تم رد جزء من المبلغ']};return s?this.lang.pick(...(labels[s]??[s,s])):'—';}
 switch(m:'login'|'register'|'reset'){this.mode.set(m);this.linkToken='';this.password='';this.message.set('');this.error.set('');this.challenge.set('');}
 async run(work:()=>Promise<unknown>){if(this.busy())return;this.busy.set(true);this.error.set('');this.message.set('');try{await work();}catch(e){if(e instanceof HttpErrorResponse&&e.status===401){this.error.set(this.t('Sign-in failed or your session expired. Check your details and try again.','تعذر تسجيل الدخول أو انتهت الجلسة. تحقق من بياناتك وحاول مجدداً.'));await this.api.ensure(true);}else this.error.set(e instanceof HttpErrorResponse&&e.status===429?this.t('Too many requests. Try again later.','طلبات كثيرة. حاول لاحقاً.'):this.t('Unable to complete this request. Check the details or try again.','تعذر إكمال الطلب. تحقق من البيانات أو حاول مجدداً.'));}finally{this.busy.set(false);}}
 async submit(){await this.run(async()=>{const m=this.mode();try{if(m==='login'){await this.api.login(this.email,this.password);await this.refresh();}else if(m==='complete'){await this.api.complete(this.kind,this.linkToken,this.password,this.name);this.linkToken='';this.mode.set('login');if(this.api.profile())await this.refresh();else this.message.set(this.t('Password updated. Sign in now.','تم تحديث كلمة المرور. سجل الدخول الآن.'));}else{await this.api.request(m,this.email,this.lang.locale(),this.challenge());this.message.set(this.t('If eligible, an email with a private link will arrive shortly. Check spam too.','إذا كان الطلب مؤهلاً، سيصلك بريد برابط خاص قريباً. تحقق من الرسائل غير المرغوب فيها أيضاً.'));}}finally{this.password='';if(m==='register'||m==='reset'){this.challenge.set('');void this.widget()?.load();}}});}
 reload(){void this.run(()=>this.refresh());}
 async refresh(){const p=this.api.profile();if(!p)return;this.name=p.name;this.phone=p.phone??'';const [o,a]=await Promise.all([this.api.orders(),this.api.addresses()]);if(this.api.profile()?.id!==p.id)return;this.orders.set(o.items);this.next.set(o.nextOffset);this.addresses.set(a.items);this.regions.set(a.regions);}
 more(){const n=this.next();if(n!==null)void this.run(async()=>{const o=await this.api.orders(n);this.orders.update(v=>[...v,...o.items]);this.next.set(o.nextOffset);});}
 detail(id:number){void this.run(async()=>{this.selected.set({id,order:await this.api.order(id)});});}
 claim(){void this.run(async()=>{const token=this.checkout.claimToken();if(!token)throw Error();const o=await this.api.claim(token);await this.refresh();this.message.set(this.t('Order linked to your account.','تم ربط الطلب بحسابك.'));this.selected.set({id:o.id,order:await this.api.order(o.id)});});}
 saveProfile(){void this.run(async()=>{const p=this.api.profile();if(!p)return;await this.api.update(this.name,this.phone,p.revision);this.message.set(this.t('Profile saved.','تم حفظ الملف الشخصي.'));});}
 edit(a?:CustomerAddress){this.draft=a?{...a}:{label:'',recipientName:this.api.profile()?.name??'',phone:this.api.profile()?.phone??'',governorate:'',city:'',address:''};this.editing.set(true);}
 saveAddress(){void this.run(async()=>{this.addresses.set(await this.api.saveAddress(this.draft));this.editing.set(false);this.draft={};});}
 remove(a:CustomerAddress){if(!confirm(this.t('Remove this saved address?','حذف هذا العنوان المحفوظ؟')))return;void this.run(async()=>this.addresses.set(await this.api.deleteAddress(a)));}
 logout(){void this.run(async()=>{await this.api.logout();this.orders.set([]);this.addresses.set([]);this.selected.set(null);this.draft={};this.name='';this.phone='';this.email='';this.editing.set(false);this.switch('login');});}
}
