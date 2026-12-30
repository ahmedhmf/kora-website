import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController,provideHttpClientTesting} from '@angular/common/http/testing';
import {CustomerAccountApi} from './customer-account-api';
import {STOREFRONT_API_BASE,STOREFRONT_CATALOG_ONLY,StorefrontApi} from './storefront-api';
describe('customer account API',()=>{
 it('uses credentialed HTTP only for account routes and never transfers private responses',async()=>{
  TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting(),{provide:STOREFRONT_API_BASE,useValue:'https://test.invalid/api'},{provide:STOREFRONT_CATALOG_ONLY,useValue:false}]});
  const http=TestBed.inject(HttpTestingController),api=TestBed.inject(CustomerAccountApi);
  const pending=api.ensure();const req=http.expectOne('https://test.invalid/api/storefront/v1/account/session');
  expect(req.request.withCredentials).toBe(true);expect(req.request.transferCache).toBe(false);req.flush({enabled:true,emailAvailable:true,profile:null});await pending;
  expect(api.enabled()).toBe(true);expect(api.profile()).toBeNull();
  const login=api.login('test@example.com','test-password');const loginReq=http.expectOne('https://test.invalid/api/storefront/v1/account/login');expect(loginReq.request.withCredentials).toBe(true);loginReq.flush({profile:{id:'1',email:'test@example.com',name:'Test',revision:1}});await login;
  expect(api.profile()?.name).toBe('Test');
  TestBed.inject(StorefrontApi).catalog({locale:'en'}).subscribe();const publicReq=http.expectOne(r=>r.url.endsWith('/products'));expect(publicReq.request.withCredentials).toBe(false);publicReq.flush({items:[]});
  const logout=api.logout();http.expectOne('https://test.invalid/api/storefront/v1/account/logout').flush({ok:true});await logout;expect(api.profile()).toBeNull();http.verify();
 });
});
