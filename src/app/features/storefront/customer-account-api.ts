import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { isPlatformBrowser } from '@angular/common';
import { inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import { STOREFRONT_API_BASE, STOREFRONT_CATALOG_ONLY } from './storefront-api';
import { TrackingResponse, ReturnStatus, ReturnRequest, ShippingRegionLabel } from './storefront.models';

export interface CustomerProfile {id:string;email:string;name:string;phone:string|null;revision:number;verifiedAt:string}
export interface CustomerAddress {id:string;revision:number;label:string;recipientName:string;phone:string;governorate:string;city:string;address:string}
export interface CustomerOrder {id:number;orderNumber:string;createdAt:string;status:string;paymentStatus:string;totalMinor:number;shipmentStatus:string|null;refundedMinor:number}
export interface CustomerPage<T>{items:T[];nextOffset:number|null}
@Injectable({providedIn:'root'})
export class CustomerAccountApi {
 private http=inject(HttpClient);private base=inject(STOREFRONT_API_BASE).replace(/\/+$/,'')+'/storefront/v1/account';
 private preview=inject(STOREFRONT_CATALOG_ONLY);private browser=isPlatformBrowser(inject(PLATFORM_ID));
 private readonly options={credentials:'include',withCredentials:true,cache:'no-store',transferCache:false} as const;
 readonly enabled=signal(false);readonly emailAvailable=signal(false);readonly profile=signal<CustomerProfile|null>(null);readonly ready=signal(false);readonly unavailable=signal(false);
 private loading:Promise<void>|null=null;
 private get<T>(path:string){return firstValueFrom(this.http.get<T>(this.base+path,this.options).pipe(timeout(15000)));}
 private post<T>(path:string,body:unknown){return firstValueFrom(this.http.post<T>(this.base+path,body,this.options).pipe(timeout(20000)));}
 ensure(force=false):Promise<void>{
  if(!this.browser||this.preview){this.ready.set(true);return Promise.resolve();}
  if(this.loading)return this.loading;if(this.ready()&&!force)return Promise.resolve();
  this.loading=this.get<{enabled:boolean;emailAvailable:boolean;profile:CustomerProfile|null}>('/session').then(r=>{this.enabled.set(r.enabled);this.emailAvailable.set(r.emailAvailable);this.profile.set(r.profile);this.unavailable.set(false);}).catch(e=>{this.unavailable.set(!(e instanceof HttpErrorResponse&&e.status===404));this.profile.set(null);this.enabled.set(false);}).finally(()=>{this.ready.set(true);this.loading=null;});return this.loading;
 }
 async login(email:string,password:string){const r=await this.post<{profile:CustomerProfile}>('/login',{email,password});this.profile.set(r.profile);}
 request(kind:'register'|'reset',email:string,locale:string,turnstileToken:string){return this.post('/'+kind,{email,locale,turnstileToken});}
 async complete(kind:'register'|'reset',token:string,password:string,name:string){const r=await this.post<{profile:CustomerProfile|null}>('/complete',{kind,token,password,...(kind==='register'?{name}:{})});this.profile.set(r.profile);}
 async logout(){await this.post('/logout',{});this.profile.set(null);}
 async update(name:string,phone:string,revision:number){this.profile.set(await this.post<CustomerProfile>('/profile',{name,phone,revision}));}
 addresses(){return this.get<{items:CustomerAddress[];regions:ShippingRegionLabel[]}>('/addresses');}
 saveAddress(body:Partial<CustomerAddress>){return this.post<CustomerAddress[]>('/addresses',body);}
 deleteAddress(a:CustomerAddress){return this.post<CustomerAddress[]>('/addresses/remove',{id:a.id,revision:a.revision});}
 orders(offset=0){return this.get<CustomerPage<CustomerOrder>>('/orders?offset='+offset);}
 order(id:number){return this.get<TrackingResponse>('/orders/'+id);}
 claim(orderToken:string){return this.post<{id:number;orderNumber:string}>('/orders/claim',{orderToken});}
 returns(id:number){return this.get<ReturnStatus>('/orders/'+id+'/returns');}
 requestReturn(id:number,body:ReturnRequest){return this.post('/orders/'+id+'/returns',body);}
 returnPhoto(id:number,c:string,file:File){const b=new FormData();b.append('file',file);return this.post('/orders/'+id+'/returns/'+encodeURIComponent(c)+'/photos',b);}
}
