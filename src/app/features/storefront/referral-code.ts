import { DOCUMENT,isPlatformBrowser } from '@angular/common';
import { Injectable,inject,PLATFORM_ID } from '@angular/core';

export function normalizeReferral(value:string|null|undefined):string|null{
  const code=value?.trim().toUpperCase();
  return code&&/^[A-Z0-9][A-Z0-9-]{2,23}$/.test(code)?code:null;
}
@Injectable({providedIn:'root'})
export class ReferralCode {
  private readonly doc=inject(DOCUMENT);
  private readonly browser=isPlatformBrowser(inject(PLATFORM_ID));
  private readonly key='kora.checkout.referral.v1';
  private memory:string|null=null;
  read():string|null{
    if(!this.browser)return null;
    try{return normalizeReferral(this.doc.defaultView?.sessionStorage.getItem(this.key))??this.memory;}catch{return this.memory;}
  }
  capture(raw:string|null){const code=normalizeReferral(raw);if(code)this.set(code);}
  set(code:string|null){
    if(!this.browser)return;
    this.memory=code;
    try{if(code)this.doc.defaultView?.sessionStorage.setItem(this.key,code);else this.doc.defaultView?.sessionStorage.removeItem(this.key);}catch{/* same-page fallback */}
  }
}
