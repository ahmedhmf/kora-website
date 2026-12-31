import {CommonModule} from '@angular/common';
import {afterNextRender,Component,effect,ElementRef,inject,Injector,signal,viewChild} from '@angular/core';
import {FormsModule,NgForm} from '@angular/forms';
import {ActivatedRoute,RouterLink} from '@angular/router';
import {HttpErrorResponse} from '@angular/common/http';
import {CustomerAccountApi,CustomerAddress,CustomerOrder} from './customer-account-api';
import {StorefrontLanguage} from './storefront-language';
import {StorefrontSeo} from './storefront-seo';
import {CheckoutChallenge} from './checkout-challenge';
import {CheckoutSession} from './checkout-session';
import {ReturnRequestPanel} from './return-request-panel';
import {ShippingRegionLabel,TrackingResponse} from './storefront.models';
import {formatEgp} from './storefront-format';
@Component({selector:'app-account-page',imports:[CommonModule,FormsModule,RouterLink,CheckoutChallenge,ReturnRequestPanel],templateUrl:'./account-page.html',styleUrls:['./account-page.scss','./account-auth.scss']})
export class AccountPage{
 readonly api=inject(CustomerAccountApi);readonly lang=inject(StorefrontLanguage);readonly checkout=inject(CheckoutSession);private seo=inject(StorefrontSeo);
 private readonly route=inject(ActivatedRoute);private readonly injector=inject(Injector);
 readonly authHeading=viewChild<ElementRef<HTMLElement>>('authHeading');
 readonly sentEmail=signal('');readonly showPassword=signal(false);readonly showConfirmation=signal(false);
 confirmPassword='';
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
 private source(){return this.route.snapshot.queryParamMap.get('from');}
 shopPath(){const from=this.source();return from==='checkout-preview'?'/checkout-preview':from==='checkout'?'/checkout':from==='arena'?this.t('/shop-preview','/ar/shop-preview'):this.lang.shopPath();}
 continueLabel(){return this.source()==='checkout'||this.source()==='checkout-preview'?this.t('Return to checkout','العودة لإتمام الطلب'):this.t('Continue shopping','متابعة التسوق');}
 authTitle(){const m=this.mode();return this.sentEmail()?this.t('Check your email','تحقق من بريدك الإلكتروني'):m==='login'?this.t('Welcome back','أهلاً بعودتك'):m==='register'?this.t('Create your account','أنشئ حسابك'):m==='reset'?this.t('Reset your password','إعادة تعيين كلمة المرور'):this.kind==='register'?this.t('Complete your account','أكمل إنشاء حسابك'):this.t('Choose a new password','اختر كلمة مرور جديدة');}
 private focusHeading(){afterNextRender(()=>this.authHeading()?.nativeElement.focus(),{injector:this.injector});}
 switch(m:'login'|'register'|'reset'){
  if(this.mode()===m&&!this.sentEmail())return;
  this.mode.set(m);this.linkToken='';this.password='';this.confirmPassword='';this.sentEmail.set('');this.showPassword.set(false);this.showConfirmation.set(false);
  this.message.set('');this.error.set('');this.challenge.set('');this.focusHeading();
 }
 resend(){this.switch(this.mode()==='reset'?'reset':'register');}
 async run(work:()=>Promise<unknown>,authMode?:'login'|'register'|'reset'|'complete'){
  if(this.busy())return;
  this.busy.set(true);this.error.set('');this.message.set('');
  try{await work();}
  catch(e){
   const status=e instanceof HttpErrorResponse?e.status:0;
   if(status===429)this.error.set(this.t('Too many requests. Please wait and try again.','طلبات كثيرة. يرجى الانتظار والمحاولة مجدداً.'));
   else if(status===401&&authMode==='login'&&!this.api.profile())this.error.set(this.t('Email or password is incorrect. Please try again.','البريد الإلكتروني أو كلمة المرور غير صحيحة. حاول مجدداً.'));
   else if(authMode==='complete'&&(status===400||status===409))this.error.set(this.t('This link may be invalid or expired. Request a new link and try again.','قد يكون الرابط غير صالح أو منتهياً. اطلب رابطاً جديداً وحاول مجدداً.'));
   else if(status===401){this.error.set(this.t('Your session expired. Please sign in again.','انتهت صلاحية جلستك. سجل الدخول مجدداً.'));await this.api.ensure(true);if(!this.api.profile())this.clearAccountData();}
   else this.error.set(this.t('Unable to complete this request. Please check your details or try again.','تعذر إكمال الطلب. تحقق من بياناتك أو حاول مجدداً.'));
  }finally{this.busy.set(false);}
 }
 async submit(form:NgForm){
  const m=this.mode();
  if(this.busy()||this.sentEmail()||!this.api.enabled())return;
  if(form.invalid||(m==='complete'&&(this.password!==this.confirmPassword||(this.kind==='register'&&!this.name.trim())))){form.form.markAllAsTouched();return;}
  if((m==='register'||m==='reset')&&(!this.challenge()||!this.api.emailAvailable()))return;
  await this.run(async()=>{
   try{
    if(m==='login'){this.clearAccountData();await this.api.login(this.email.trim(),this.password);this.password='';this.showPassword.set(false);await this.refresh();}
    else if(m==='complete'){
     await this.api.complete(this.kind,this.linkToken,this.password,this.name.trim());
     this.switch('login');
     if(this.api.profile())await this.refresh();
     else this.message.set(this.t('Password updated. Sign in with your new password.','تم تحديث كلمة المرور. سجل الدخول بكلمة المرور الجديدة.'));
    }else{
     await this.api.request(m,this.email.trim(),this.lang.locale(),this.challenge());
     this.sentEmail.set(this.email.trim());this.focusHeading();
    }
   }finally{
    if(m==='register'||m==='reset'){this.challenge.set('');if(!this.sentEmail())void this.widget()?.load();}
    if(m==='login'||m==='complete'){this.password='';this.confirmPassword='';this.showPassword.set(false);this.showConfirmation.set(false);}
   }
  },m);
 }
 reload(){void this.run(()=>this.refresh());}
 async refresh(){const p=this.api.profile();if(!p)return;this.name=p.name;this.phone=p.phone??'';const [o,a]=await Promise.all([this.api.orders(),this.api.addresses()]);if(this.api.profile()?.id!==p.id)return;this.orders.set(o.items);this.next.set(o.nextOffset);this.addresses.set(a.items);this.regions.set(a.regions);}
 more(){const n=this.next();if(n!==null)void this.run(async()=>{const o=await this.api.orders(n);this.orders.update(v=>[...v,...o.items]);this.next.set(o.nextOffset);});}
 detail(id:number){void this.run(async()=>{this.selected.set({id,order:await this.api.order(id)});});}
 claim(){void this.run(async()=>{const token=this.checkout.claimToken();if(!token)throw Error();const o=await this.api.claim(token);await this.refresh();this.message.set(this.t('Order linked to your account.','تم ربط الطلب بحسابك.'));this.selected.set({id:o.id,order:await this.api.order(o.id)});});}
 saveProfile(){void this.run(async()=>{const p=this.api.profile();if(!p)return;await this.api.update(this.name,this.phone,p.revision);this.message.set(this.t('Profile saved.','تم حفظ الملف الشخصي.'));});}
 edit(a?:CustomerAddress){this.draft=a?{...a}:{label:'',recipientName:this.api.profile()?.name??'',phone:this.api.profile()?.phone??'',governorate:'',city:'',address:''};this.editing.set(true);}
 saveAddress(){void this.run(async()=>{this.addresses.set(await this.api.saveAddress(this.draft));this.editing.set(false);this.draft={};});}
 remove(a:CustomerAddress){if(!confirm(this.t('Remove this saved address?','حذف هذا العنوان المحفوظ؟')))return;void this.run(async()=>this.addresses.set(await this.api.deleteAddress(a)));}
 private clearAccountData(){this.orders.set([]);this.next.set(null);this.addresses.set([]);this.regions.set([]);this.selected.set(null);this.draft={};this.name='';this.phone='';this.editing.set(false);}
 logout(){void this.run(async()=>{await this.api.logout();this.clearAccountData();this.email='';this.password='';this.confirmPassword='';this.switch('login');this.focusHeading();});}
}
