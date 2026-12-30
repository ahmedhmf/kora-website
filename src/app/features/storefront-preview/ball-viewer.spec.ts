import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { StorefrontApi } from '../storefront/storefront-api';
import { ProductMedia, ProductSummary } from '../storefront/storefront.models';
import { BallViewer } from './ball-viewer';
import { TURNTABLE_CATALOG } from './turntable-frames';

describe('configured frame viewer',()=>{
  it('prepares four images at a time, then permits full wrapped rotation and falls back on a failed frame',async()=>{
    const proto = HTMLDialogElement.prototype;
    const show = Object.getOwnPropertyDescriptor(proto,'showModal');
    const close = Object.getOwnPropertyDescriptor(proto,'close');
    Object.defineProperty(proto,'showModal',{configurable:true,value:function(this:HTMLDialogElement){this.setAttribute('open','');}});
    Object.defineProperty(proto,'close',{configurable:true,value:function(this:HTMLDialogElement){this.removeAttribute('open');}});
    const media:ProductMedia[]=Array.from({length:12},(_,i)=>{
      const id='aaaaaaaa-0000-4000-8000-'+String(i).padStart(12,'0');
      return {id,alt:'fixture '+i,path:'/storefront/v1/products/test-ball/media/'+id,primary:i===0,width:640,height:640};
    });
    const item:ProductSummary={slug:'test-ball',market:'EG',category:'football',featured:false,name:'Test ball',shortDescription:'',availability:'in_stock',
      image:media[0],price:{currency:'EGP',minorUnitExponent:2,taxInclusive:true,minAmountMinor:100,maxAmountMinor:100}};
    TestBed.configureTestingModule({providers:[
      provideRouter([]),
      {provide:StorefrontApi,useValue:{product:()=>of({...item,media}),image:(path:string)=>'https://fixtures.invalid'+path}},
      {provide:TURNTABLE_CATALOG,useValue:{'test-ball':{label:{en:'White size 5',ar:'أبيض مقاس ٥'},ids:media.map(i=>i.id)}}},
    ]});
    const fixture=TestBed.createComponent(BallViewer);
    fixture.componentRef.setInput('item',item);
    fixture.componentRef.setInput('locale','en');
    fixture.detectChanges();
    await fixture.whenStable();
    const component=fixture.componentInstance;
    const original=document.createElement.bind(document);
    const images:HTMLImageElement[]=[];
    const spy=vi.spyOn(document,'createElement').mockImplementation((tag:string,options?:ElementCreationOptions)=>{
      const element=original(tag,options);
      if(tag==='img') images.push(element as HTMLImageElement);
      return element;
    });
    try {
      const promise=component['switchMode']('spin');
      expect(images).toHaveLength(4);
      for(let batch=0;batch<3;batch++){
        expect(images).toHaveLength((batch+1)*4);
        for(const image of images.slice(batch*4,batch*4+4)) image.dispatchEvent(new Event('load'));
        await Promise.resolve(); await Promise.resolve();
      }
      await promise;
      expect(component['mode']()).toBe('spin');
      component['step'](-1);
      expect(component['index']()).toBe(11);
      component['step'](1);
      expect(component['index']()).toBe(0);
      component['onSpinError']();
      expect(component['mode']()).toBe('photos');
      expect(component['spinIssue']()).toBe(true);
    } finally {
      spy.mockRestore(); fixture.destroy();
      if(show) Object.defineProperty(proto,'showModal',show); else Reflect.deleteProperty(proto,'showModal');
      if(close) Object.defineProperty(proto,'close',close); else Reflect.deleteProperty(proto,'close');
    }
  });
});
