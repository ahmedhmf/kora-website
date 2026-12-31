import { Component, afterNextRender, forwardRef, output, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { AccountPage } from './account-page';
import { CheckoutChallenge } from './checkout-challenge';
import { CheckoutSession } from './checkout-session';
import { CustomerAccountApi, CustomerProfile } from './customer-account-api';
import { StorefrontLanguage } from './storefront-language';
import { StorefrontSeo } from './storefront-seo';

@Component({
 selector:'app-checkout-challenge',template:'<span>Test verification</span>',
 providers:[{provide:CheckoutChallenge,useExisting:forwardRef(()=>TestChallenge)}],
})
class TestChallenge {
 readonly token=output<string>();
 constructor(){afterNextRender(()=>this.token.emit('synthetic-proof'));}
 load(){this.token.emit('synthetic-proof');}
}
describe('premium account experience',()=>{
 let fixture:ComponentFixture<AccountPage>;
 const profile:CustomerProfile={id:'customer',name:'Ahmed',email:'test@example.com',phone:null,revision:1,verifiedAt:'2026-01-01'};
 const api={
  ready:signal(true),enabled:signal(true),emailAvailable:signal(true),profile:signal<CustomerProfile|null>(null),
  ensure:vi.fn(async()=>{}), login:vi.fn(async(_email:string,_password:string)=>{api.profile.set(profile);}),
  request:vi.fn(async(_kind:string,_email:string,_locale:string,_token:string)=>({ok:true})),
  complete:vi.fn(async(kind:string,_token:string,_pass:string,_name:string)=>{api.profile.set(kind==='register'?profile:null);}),
  orders:vi.fn(async()=>({items:[],nextOffset:null})),addresses:vi.fn(async()=>({items:[],regions:[]})),
  logout:vi.fn(async()=>{api.profile.set(null);}),
 };
 beforeEach(()=>{
  vi.clearAllMocks();api.ready.set(true);api.enabled.set(true);api.emailAvailable.set(true);api.profile.set(null);
  localStorage.removeItem('kora.store.locale');sessionStorage.removeItem('kora.account.challenge.v1');
  TestBed.configureTestingModule({imports:[AccountPage],providers:[
   provideRouter([]),{provide:ActivatedRoute,useValue:{snapshot:{queryParamMap:convertToParamMap({from:'arena'})}}},
   {provide:CustomerAccountApi,useValue:api},{provide:StorefrontSeo,useValue:{update:vi.fn()}},
   {provide:CheckoutSession,useValue:{hasTracking:()=>false}},
  ]});
  TestBed.overrideComponent(AccountPage,{remove:{imports:[CheckoutChallenge]},add:{imports:[TestChallenge]}});
 });
 afterEach(()=>{localStorage.removeItem('kora.store.locale');sessionStorage.removeItem('kora.account.challenge.v1');});
 async function render(){fixture=TestBed.createComponent(AccountPage);fixture.detectChanges();await fixture.whenStable();fixture.detectChanges();return fixture.nativeElement as HTMLElement;}
 async function update(){await new Promise(resolve=>setTimeout(resolve,0));await fixture.whenStable();fixture.detectChanges();await fixture.whenStable();}
 function input(id:string,value:string){const el=fixture.nativeElement.querySelector(id) as HTMLInputElement;el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));}
 function click(selector:string){(fixture.nativeElement.querySelector(selector) as HTMLButtonElement).click();}
 function submit(){fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));}
 it('validates sign-in fields, toggles password visibility and loads the real account dashboard',async()=>{
  const root=await render();
  expect(root.querySelector('.shop-back')?.getAttribute('href')).toBe('/shop-preview');
  expect(root.querySelector('h1')?.textContent).toContain('Welcome back');
  submit();await update();expect(api.login).not.toHaveBeenCalled();expect(root.textContent).toContain('Enter a valid email address');
  input('#account-email','test@example.com');input('#account-password','test password');await update();
  click('.password-toggle');await update();expect(root.querySelector('#account-password')?.getAttribute('type')).toBe('text');
  submit();await update();expect(api.login).toHaveBeenCalledWith('test@example.com','test password');expect(root.textContent).toContain('Welcome, Ahmed');
  expect(api.orders).toHaveBeenCalled();expect(api.addresses).toHaveBeenCalled();
 });
 it('requests registration without revealing account existence and supports a fresh verification for resend',async()=>{
  const root=await render();click('.auth-switch button:nth-child(2)');await update();
  input('#account-email','test@example.com');await update();
  // Pressing the already active tab must not discard the verification token.
  click('.auth-switch button:nth-child(2)');await update();submit();await update();
  expect(api.request).toHaveBeenCalledWith('register','test@example.com','en','synthetic-proof');
  expect(root.querySelector('h1')?.textContent).toContain('Check your email');expect(root.textContent).toContain('If eligible');
  click('.auth-primary');await update();expect((root.querySelector('#account-email') as HTMLInputElement)?.value).toBe('test@example.com');
  submit();await update();expect(api.request).toHaveBeenCalledTimes(2);
 });
 it('handles a failed credential check without disclosing whether the email exists',async()=>{
  api.login.mockRejectedValueOnce(new HttpErrorResponse({status:401}));
  const root=await render();input('#account-email','test@example.com');input('#account-password','wrong');await update();submit();await update();
  expect(root.querySelector('[role=alert]')?.textContent).toContain('Email or password is incorrect');
  expect(root.querySelector('h1')?.textContent).toContain('Welcome back');
 });
 it('consumes private registration token, requires matching passwords and completes account',async()=>{
  sessionStorage.setItem('kora.account.challenge.v1','register.en.'+'a'.repeat(43));
  const root=await render();expect(root.querySelector('h1')?.textContent).toContain('Complete your account');expect(sessionStorage.getItem('kora.account.challenge.v1')).toBeNull();
  input('#account-name','Ahmed');input('#account-password','long safe password');input('#account-confirm','different password');await update();submit();await update();
  expect(api.complete).not.toHaveBeenCalled();expect(root.textContent).toContain('Passwords do not match');
  input('#account-confirm','long safe password');await update();submit();await update();
  expect(api.complete).toHaveBeenCalledWith('register','a'.repeat(43),'long safe password','Ahmed');expect(root.textContent).toContain('Welcome, Ahmed');
 });
 it('provides Arabic reset and correct guest navigation',async()=>{
  TestBed.inject(StorefrontLanguage).set('ar');const root=await render();
  expect(root.querySelector('.shop-back')?.getAttribute('href')).toBe('/ar/shop-preview');
  click('.forgot');await update();input('#account-email','test@example.com');await update();submit();await update();
  expect(api.request).toHaveBeenCalledWith('reset','test@example.com','ar','synthetic-proof');expect(root.querySelector('h1')?.textContent).toContain('تحقق من بريدك الإلكتروني');
 });
 it('completes a password reset without opening a new session and allows signing in again',async()=>{
  sessionStorage.setItem('kora.account.challenge.v1','reset.en.'+'b'.repeat(43));
  const root=await render();expect(root.querySelector('#account-name')).toBeNull();
  input('#account-password','new long password');input('#account-confirm','new long password');await update();submit();await update();
  expect(api.complete).toHaveBeenCalledWith('reset','b'.repeat(43),'new long password','');expect(root.querySelector('h1')?.textContent).toContain('Welcome back');
  expect(root.querySelector('[role=status]')?.textContent).toContain('Password updated');
 });
 it('explains expired private links and lets the customer request a new one',async()=>{
  sessionStorage.setItem('kora.account.challenge.v1','register.en.'+'c'.repeat(43));api.complete.mockRejectedValueOnce(new HttpErrorResponse({status:400}));
  const root=await render();input('#account-name','Ahmed');input('#account-password','long safe password');input('#account-confirm','long safe password');await update();submit();await update();
  expect(root.querySelector('[role=alert]')?.textContent).toContain('invalid or expired');click('.auth-inner > .auth-link');await update();
  expect(root.querySelector('h1')?.textContent).toContain('Create your account');
 });
 it('keeps already verified customers able to sign in if email is unavailable',async()=>{
  api.emailAvailable.set(false);const root=await render();expect(root.querySelector('.auth-switch')).toBeNull();expect(root.querySelector('#account-password')).not.toBeNull();expect(root.querySelector('.forgot')).toBeNull();
 });
});
