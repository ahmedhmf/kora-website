import {HttpClient} from '@angular/common/http';
import {inject,Injectable} from '@angular/core';
import {firstValueFrom,timeout} from 'rxjs';
import {STOREFRONT_API_BASE,STOREFRONT_CATALOG_ONLY} from './storefront-api';
export interface SupportSummary {id:string;reference:string;subject:string;category:string;status:string;createdAt:string;updatedAt:string}
export interface SupportMessage {id:string;kind:'staff'|'customer';body:string;createdAt:string}
export interface SupportTicket extends SupportSummary{messages:SupportMessage[]}
@Injectable({providedIn:'root'})
export class SupportApi{
 private http=inject(HttpClient);private base=inject(STOREFRONT_API_BASE).replace(/\/+$/,'')+'/storefront/v1';private preview=inject(STOREFRONT_CATALOG_ONLY);
 private opts(account:boolean,token?:string){return {credentials:account?'include' as const:'omit' as const,withCredentials:account,cache:'no-store' as const,transferCache:false,...(token?{headers:{Authorization:'Bearer '+token}}:{})};}
 private get<T>(path:string,account=false,token?:string){return firstValueFrom(this.http.get<T>(this.base+path,this.opts(account,token)).pipe(timeout(15000)));}
 private post<T>(path:string,b:unknown,account=false,token?:string){return firstValueFrom(this.http.post<T>(this.base+path,b,this.opts(account,token)).pipe(timeout(20000)));}
 config(){return this.preview?Promise.resolve({enabled:false,guestAvailable:false}):this.get<{enabled:boolean;guestAvailable:boolean}>('/support/config');}
 create(b:unknown,account:boolean){return this.post<{id:string;reference:string}>(account?'/account/support/tickets':'/support/tickets',b,account);}
 list(offset=0){return this.get<{items:SupportSummary[];nextOffset:number|null}>('/account/support/tickets?offset='+offset,true);}
 detail(id:string){return this.get<SupportTicket>('/account/support/tickets/'+encodeURIComponent(id),true);}
 verify(token:string){return this.post<SupportTicket>('/support/verify',{},false,token);}
 guest(token:string){return this.get<SupportTicket>('/support/ticket',false,token);}
 reply(body:string,id:string|null,token:string){return id?this.post<SupportTicket>('/account/support/tickets/'+encodeURIComponent(id)+'/reply',{message:body},true):this.post<SupportTicket>('/support/reply',{message:body},false,token);}
}
