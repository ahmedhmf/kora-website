import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController,provideHttpClientTesting} from '@angular/common/http/testing';
import {SupportApi} from './support-api';
import {STOREFRONT_API_BASE,STOREFRONT_CATALOG_ONLY} from './storefront-api';
describe('support API privacy',()=>{
 it('isolates guest bearer credentials and account cookies from URLs and transfer cache',async()=>{
  TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting(),{provide:STOREFRONT_API_BASE,useValue:'https://test.invalid/api'},{provide:STOREFRONT_CATALOG_ONLY,useValue:false}]});
  const http=TestBed.inject(HttpTestingController),api=TestBed.inject(SupportApi),base='https://test.invalid/api/storefront/v1';
  const g=api.verify('secret');const gr=http.expectOne(base+'/support/verify');expect(gr.request.withCredentials).toBe(false);expect(gr.request.transferCache).toBe(false);expect(gr.request.headers.get('Authorization')).toBe('Bearer secret');gr.flush({id:'1',messages:[]});await g;
  const a=api.list();const ar=http.expectOne(base+'/account/support/tickets?offset=0');expect(ar.request.withCredentials).toBe(true);expect(ar.request.transferCache).toBe(false);expect(ar.request.headers.has('Authorization')).toBe(false);ar.flush({items:[],nextOffset:null});await a;
  const b=api.create({subject:'question'},false);const br=http.expectOne(base+'/support/tickets');expect(br.request.withCredentials).toBe(false);br.flush({id:'1',reference:'KS-000001'});await b;http.verify();
 });
});
