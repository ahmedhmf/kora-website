import {Component,computed,effect,inject,input,signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {CustomerAccountApi} from './customer-account-api';
import {CheckoutSession} from './checkout-session';
import {StorefrontLanguage} from './storefront-language';
import {TrackingResponse,ReturnStatus,ReturnReason,ReturnRequest} from './storefront.models';
import {formatEgp} from './storefront-format';
@Component({selector:'app-return-request-panel',imports:[FormsModule],template:`
<section class="returns" [attr.dir]="lang.direction()">
 <div class="top"><div><h2>{{lang.pick('Returns & exchanges','الإرجاع والاستبدال')}}</h2><p>{{lang.pick('Request a review of delivered items.','اطلب مراجعة المنتجات التي تم تسليمها.')}}</p></div><button type="button" class="link" (click)="load()" [disabled]="busy()">{{lang.pick('Refresh','تحديث')}}</button></div>
 @if(error()){<p role="alert" class="notice">{{error()}}</p>}
 @if(loading()){<p role="status">{{lang.pick('Checking return options…','جارٍ التحقق من خيارات الإرجاع…')}}</p>}
 @if(data();as d){
  @for(c of d.cases;track c.id){
   <article class="case"><div class="top"><strong>{{c.kind==='return'?lang.pick('Return','إرجاع'):lang.pick('Exchange','استبدال')}}</strong><span class="pill">{{status(c.status)}}</span></div>
   @for(item of c.items;track item.productId){<p>{{name(item.productId)}} × {{item.quantity}}</p>}
   @if(c.message){<p class="message">{{c.message}}</p>}
   @if(c.refundedMinor>0){<p>{{lang.pick('Verified refund recorded','تم تسجيل رد المبلغ المؤكد')}}: {{money(c.refundedMinor)}}</p>}
   @if(c.status==='requested' && c.photoCount<2){<label>{{lang.pick('Optional evidence photo (JPEG, PNG or WebP, max 3 MB)','صورة اختيارية (JPEG أو PNG أو WebP، حتى 3 ميجابايت)')}}<input type="file" accept="image/jpeg,image/png,image/webp" [disabled]="busy()" (change)="upload(c.id,$event)"></label>}
   </article>
  }
  @if(d.available){
   @if(!open()){<button type="button" class="primary" (click)="open.set(true)">{{lang.pick('Request return or exchange','طلب إرجاع أو استبدال')}}</button>}
   @else{
    <form (ngSubmit)="submit()" class="form">
     <label>{{lang.pick('Request type','نوع الطلب')}}<select name="kind" [(ngModel)]="kind" [disabled]="busy()"><option value="return">{{lang.pick('Return','إرجاع')}}</option><option value="exchange">{{lang.pick('Exchange','استبدال')}}</option></select></label>
     <div><strong>{{lang.pick('Choose quantities','اختر الكميات')}}</strong>@for(i of d.items;track i.productId){<div class="item"><div><strong>{{name(i.productId)}}</strong><span>{{i.size||''}} {{i.color||''}} · {{lang.pick('Available to request','متاح للطلب')}}: {{i.quantity}}</span></div><label class="qty" [attr.aria-label]="name(i.productId)">{{lang.pick('Qty','الكمية')}}<select [name]="'qty'+i.productId" [ngModel]="quantities()[i.productId]||0" (ngModelChange)="setQty(i.productId,$event)" [disabled]="busy()">@for(n of numbers(i.quantity);track n){<option [ngValue]="n">{{n}}</option>}</select></label></div>}</div>
     <label>{{lang.pick('Reason','السبب')}}<select name="reason" [(ngModel)]="reason" [disabled]="busy()">@for(r of reasons;track r){<option [value]="r">{{reasonLabel(r)}}</option>}</select></label>
     <label>{{kind==='exchange'?lang.pick('Desired replacement / size and details','المنتج أو المقاس المطلوب والتفاصيل'):lang.pick('Additional details (optional)','تفاصيل إضافية (اختياري)')}}<textarea name="note" [(ngModel)]="note" maxlength="500" rows="3" [disabled]="busy()"></textarea></label>
     <p class="hint">{{lang.pick('Submitting a request does not guarantee approval or a refund. Keep the items until KORA confirms the next steps.','إرسال الطلب لا يعني الموافقة أو رد المبلغ. احتفظ بالمنتجات حتى تؤكد كورا الخطوات التالية.')}}</p>
     <div class="buttons"><button class="primary" type="submit" [disabled]="busy()||!count()">{{lang.pick('Submit request','إرسال الطلب')}}</button><button type="button" class="link" [disabled]="busy()" (click)="open.set(false)">{{lang.pick('Cancel','إلغاء')}}</button></div>
    </form>
   }
  } @else if(!d.cases.length){<p>{{lang.pick('Online return requests are not available for this order. Contact KORA support if you need help.','طلبات الإرجاع عبر الإنترنت غير متاحة لهذا الطلب. تواصل مع دعم كورا للمساعدة.')}}</p>}
 }
</section>`,styles:[`:host{display:block}.returns{border:1px solid #444;border-radius:10px;padding:1.2rem;display:grid;gap:1rem;color:inherit}.top{display:flex;justify-content:space-between;align-items:start;gap:1rem;flex-wrap:wrap}h2{font-size:1.3rem;margin:0}p{margin:.25rem 0;line-height:1.5;font-size:.92rem}.case{border:1px solid #555;border-radius:7px;padding:.9rem;display:grid;gap:.45rem}.pill{border:1px solid #777;border-radius:20px;padding:.2rem .65rem;font-size:.78rem}.notice{color:#ffb4b4}.form{display:grid;gap:1rem}label{display:grid;gap:.35rem;font-size:.9rem}select,textarea,input[type=file]{font:inherit;color:inherit;background:#151515;border:1px solid #666;padding:.55rem;border-radius:5px;width:100%;min-width:0;box-sizing:border-box}option{color:#fff;background:#151515}.item{display:flex;justify-content:space-between;gap:.7rem;padding:.7rem 0;border-bottom:1px solid #444;align-items:center}.item span{display:block;font-size:.8rem;opacity:.8}.qty{width:5.5rem;flex-shrink:0}.buttons{display:flex;flex-wrap:wrap;gap:.7rem}button{cursor:pointer;font:inherit}.primary{background:#d90006;color:#fff;border:0;border-radius:5px;padding:.8rem 1rem;font-weight:bold}.link{border:0;background:transparent;color:inherit;text-decoration:underline;padding:.45rem}.hint{font-size:.82rem;opacity:.85}button:disabled{opacity:.5;cursor:not-allowed}`]})
export class ReturnRequestPanel{
 readonly order=input.required<TrackingResponse>();readonly accountOrderId=input<number|null>(null);private account=inject(CustomerAccountApi);readonly lang=inject(StorefrontLanguage);private session=inject(CheckoutSession);
 readonly data=signal<ReturnStatus|null>(null);readonly loading=signal(true);readonly saving=signal(false);readonly busy=computed(()=>this.loading()||this.saving());readonly error=signal('');readonly open=signal(false);
 readonly quantities=signal<Record<number,number>>({});readonly count=computed(()=>Object.values(this.quantities()).reduce((a,b)=>a+b,0));
 readonly reasons:ReturnReason[]=['defective','damaged','wrong_item','size','changed_mind','other'];kind:'return'|'exchange'='return';reason:ReturnReason='defective';note='';private key='';private requestNumber=0;
 constructor(){effect(()=>{this.order().orderNumber;this.accountOrderId();this.data.set(null);this.open.set(false);this.quantities.set({});this.key='';void this.load();});}
 async load(){const seq=++this.requestNumber;this.loading.set(true);this.error.set('');try{const d=await (this.accountOrderId()!==null?this.account.returns(this.accountOrderId()!):this.session.returnStatus());if(seq===this.requestNumber)this.data.set(d);}catch{if(seq===this.requestNumber)this.error.set(this.lang.pick('Unable to load return options. Try again.','تعذر تحميل خيارات الإرجاع. حاول مرة أخرى.'));}finally{if(seq===this.requestNumber)this.loading.set(false);}}
 status(s:string){const labels:Record<string,[string,string]>={requested:['Under review','قيد المراجعة'],approved:['Approved','تمت الموافقة'],rejected:['Not approved','لم تتم الموافقة'],inspected:['Inspected','تم الفحص'],completed:['Completed','مكتمل']};const l=labels[s]??[s,s];return this.lang.pick(...l);}
 reasonLabel(r:ReturnReason){const l:Record<ReturnReason,[string,string]>={defective:['Defective','عيب في المنتج'],damaged:['Damaged','تالف'],wrong_item:['Wrong item','منتج غير صحيح'],size:['Size','المقاس'],changed_mind:['Changed mind','تغيير الرأي'],other:['Other','أخرى']};return this.lang.pick(...l[r]);}
 name(id:number){return this.order().lines.find(l=>l.productId===id)?.name??this.data()?.items.find(l=>l.productId===id)?.name??this.lang.pick('Item','منتج');}
 money(n:number){return formatEgp(n,this.lang.locale());}
 numbers(n:number){return Array.from({length:Math.min(20,n)+1},(_,i)=>i);}
 setQty(id:number,n:number){this.quantities.update(q=>({...q,[id]:n}));}
 async submit(){if(this.busy()||!this.count()||!this.data()?.available)return;this.saving.set(true);this.error.set('');if(!this.key)this.key=crypto.randomUUID();
  const body:ReturnRequest={requestKey:this.key,kind:this.kind,reason:this.reason,note:this.note,locale:this.lang.locale(),items:Object.entries(this.quantities()).filter(([,n])=>n>0).map(([id,quantity])=>({productId:Number(id),quantity}))};
  try{await (this.accountOrderId()!==null?this.account.requestReturn(this.accountOrderId()!,body):this.session.requestReturn(body));this.key='';this.quantities.set({});this.note='';this.open.set(false);await this.load();}catch{this.error.set(this.lang.pick('Request could not be confirmed. Refresh before trying again, or retry the same request.','تعذر تأكيد الطلب. حدّث الصفحة قبل إعادة المحاولة، أو أعد إرسال الطلب نفسه.'));}finally{this.saving.set(false);}}
 async upload(id:string,e:Event){const input=e.target as HTMLInputElement,file=input.files?.[0];if(!file||this.busy())return;input.value='';if(file.size>3*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type)){this.error.set(this.lang.pick('Choose an image up to 3 MB.','اختر صورة حتى 3 ميجابايت.'));return;}
  this.saving.set(true);this.error.set('');try{await (this.accountOrderId()!==null?this.account.returnPhoto(this.accountOrderId()!,id,file):this.session.returnPhoto(id,file));await this.load();}catch{this.error.set(this.lang.pick('Photo could not be confirmed. Refresh before retrying.','تعذر تأكيد رفع الصورة. حدّث الصفحة قبل المحاولة مجدداً.'));}finally{this.saving.set(false);}}
}
