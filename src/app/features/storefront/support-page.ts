import {CommonModule} from '@angular/common';
import {afterNextRender,Component,effect,inject,signal,viewChild} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute,RouterLink} from '@angular/router';
import {CustomerAccountApi,CustomerOrder} from './customer-account-api';
import {StorefrontLanguage} from './storefront-language';
import {StorefrontSeo} from './storefront-seo';
import {CheckoutChallenge} from './checkout-challenge';
import {CheckoutSession} from './checkout-session';
import {SupportApi,SupportSummary,SupportTicket} from './support-api';
import {ReturnCase} from './storefront.models';
@Component({selector:'app-support-page',imports:[CommonModule,FormsModule,RouterLink,CheckoutChallenge],templateUrl:'./support-page.html',styleUrl:'./support-page.scss'})
export class SupportPage{
 readonly lang=inject(StorefrontLanguage);readonly account=inject(CustomerAccountApi);private api=inject(SupportApi);private checkout=inject(CheckoutSession);private seo=inject(StorefrontSeo);private route=inject(ActivatedRoute);
 readonly ready=signal(false);readonly enabled=signal(false);readonly guestAvailable=signal(false);readonly busy=signal(false);readonly error=signal('');readonly reference=signal('');readonly ticket=signal<SupportTicket|null>(null);readonly list=signal<SupportSummary[]>([]);readonly next=signal<number|null>(null);readonly orders=signal<CustomerOrder[]>([]);readonly orderNext=signal<number|null>(null);readonly returns=signal<ReturnCase[]>([]);readonly challenge=signal('');readonly widget=viewChild(CheckoutChallenge);readonly guestMode=signal(false);readonly needsConfirm=signal(false);
 private token='';private requestKey='';private requestSignature='';private selectedId:string|null=null;
 name='';email='';phone='';category='general';subject='';body='';replyBody='';orderId:number|null=null;returnId:string|null=null;linkGuest=false;
 readonly categories=['general','order','shipping','return','warranty','product'];readonly trackAvailable=()=>!!this.checkout.claimToken();
 constructor(){effect(()=>this.seo.update(this.t('Customer support | KORA','دعم العملاء | كورا'),' ',false));afterNextRender(async()=>{try{const raw=sessionStorage.getItem('kora.support.link.v1');sessionStorage.removeItem('kora.support.link.v1');const m=raw?.match(/^(en|ar)\.([A-Za-z0-9_-]{43})$/);if(m){this.lang.set(m[1] as 'en'|'ar');this.token=m[2];this.guestMode.set(true);this.needsConfirm.set(true);}}catch{}
  await this.run(async()=>{const cfg=await this.api.config();this.enabled.set(cfg.enabled);this.guestAvailable.set(cfg.guestAvailable);await this.account.ensure();if(cfg.enabled&&this.account.profile()&&!this.guestMode()){await this.loadList();await this.loadOrders();const requested=Number(this.route.snapshot.queryParamMap.get('orderId'));if(this.orders().some(o=>o.id===requested))await this.selectOrder(requested);}});this.ready.set(true);
 });}
 t(en:string,ar:string){return this.lang.pick(en,ar);}
 label(s:string){const m:Record<string,[string,string]>={general:['General enquiry','استفسار عام'],order:['Order','طلب'],shipping:['Delivery / shipping','التوصيل والشحن'],return:['Return or exchange','إرجاع أو استبدال'],warranty:['Warranty / manufacturing defect','الضمان أو عيب التصنيع'],product:['Product question','استفسار عن منتج'],open:['Open','مفتوح'],in_progress:['In progress','قيد المعالجة'],waiting_customer:['Waiting for your reply','بانتظار ردك'],resolved:['Resolved','تم الحل'],closed:['Closed','مغلق'],pending_verification:['Awaiting verification','بانتظار التحقق']};return this.lang.pick(...(m[s]??[s,s]));}
 async run(fn:()=>Promise<unknown>){if(this.busy())return;this.busy.set(true);this.error.set('');try{await fn();}catch(e:any){this.error.set(e?.status===429?this.t('Too many requests. Try again later.','طلبات كثيرة. حاول لاحقاً.'):this.t('Unable to complete the request. Check the details and try again.','تعذر إكمال الطلب. تحقق من التفاصيل وحاول مجدداً.'));}finally{this.busy.set(false);}}
 async loadList(offset=0){const r=await this.api.list(offset);this.list.set(offset?[...this.list(),...r.items]:r.items);this.next.set(r.nextOffset);}
 async loadOrders(offset=0){const r=await this.account.orders(offset);this.orders.set(offset?[...this.orders(),...r.items]:r.items);this.orderNext.set(r.nextOffset);}
 chooseOrder(id:number|null){void this.run(()=>this.selectOrder(id));}
 moreOrders(){const n=this.orderNext();if(n!==null)void this.run(()=>this.loadOrders(n));}
 moreTickets(){const n=this.next();if(n!==null)void this.run(()=>this.loadList(n));}
 async selectOrder(id:number|null){this.orderId=id;this.returnId=null;this.returns.set([]);if(id){const r=await this.account.returns(id);if(this.orderId===id)this.returns.set(r.cases);}}
 submit(){void this.run(async()=>{const signed=!!this.account.profile();const fields={locale:this.lang.locale(),category:this.category,subject:this.subject,message:this.body,...(signed?{orderId:this.orderId,returnId:this.returnId}:{name:this.name,email:this.email,phone:this.phone,...(this.linkGuest?{orderToken:this.checkout.claimToken()}: {})})};const signature=JSON.stringify(fields);if(!this.requestKey||signature!==this.requestSignature){this.requestKey=crypto.randomUUID();this.requestSignature=signature;}const payload={...fields,requestKey:this.requestKey};
  try{const r=await this.api.create(signed?payload:{...payload,turnstileToken:this.challenge()},signed);
   this.reference.set(r.reference);this.requestKey='';this.subject='';this.body='';if(signed){await this.loadList();this.selectedId=r.id;this.ticket.set(await this.api.detail(r.id));}
  }finally{if(!signed){this.challenge.set('');void this.widget()?.load();}}
 });}
 open(id:string){void this.run(async()=>{this.selectedId=id;this.ticket.set(await this.api.detail(id));this.replyBody='';});}
 confirmGuest(){void this.run(async()=>{this.ticket.set(await this.api.verify(this.token));this.needsConfirm.set(false);});}
 refresh(){void this.run(async()=>{this.ticket.set(this.guestMode()?await this.api.guest(this.token):await this.api.detail(this.selectedId!));});}
 reply(){void this.run(async()=>{this.ticket.set(await this.api.reply(this.replyBody,this.guestMode()?null:this.selectedId,this.token));this.replyBody='';if(!this.guestMode())await this.loadList();});}
 close(){this.ticket.set(null);this.selectedId=null;this.replyBody='';if(this.guestMode()){this.guestMode.set(false);this.needsConfirm.set(false);this.token='';if(this.account.profile())void this.run(async()=>{await this.loadList();await this.loadOrders();});}}
}
