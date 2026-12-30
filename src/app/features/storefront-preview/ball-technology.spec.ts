import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { BallTechnology } from './ball-technology';
import { publicSpecifications } from '../storefront/public-specifications';
import { STOREFRONT_API_BASE } from '../storefront/storefront-api';

const raw = [
  {key:'construction', value:'Fixture bonding'},
  {key:'outerMaterial', value:'Fixture outer material'},
  {key:'foam', value:'Fixture cushioning'},
  {key:'bladder', value:'Fixture bladder'},
  {key:'privateCost', value:'Private'},
];

function setup(specs = publicSpecifications(raw, 'en')) {
  TestBed.configureTestingModule({providers:[provideHttpClient(), {provide:STOREFRONT_API_BASE,useValue:'https://test.invalid/api'}]});
  const fixture = TestBed.createComponent(BallTechnology);
  fixture.componentRef.setInput('specs', specs);
  fixture.componentRef.setInput('locale', 'en');
  fixture.componentRef.setInput('productName', 'Fixture ball');
  fixture.componentRef.setInput('productSlug', 'fixture-ball');
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const select = (key: string) => {
    root.querySelector<HTMLButtonElement>('[data-technology="'+key+'"]')!.click();
    fixture.detectChanges();
  };
  return {fixture, root, select};
}

describe('BallTechnology', () => {
  it('displays all published values and selects only the corresponding conceptual layer', () => {
    const {root,select} = setup();
    expect(root.querySelectorAll('.technology-control')).toHaveLength(4);
    expect(root.querySelectorAll('.layer')).toHaveLength(3);
    expect(root.querySelector('.layer.active')?.getAttribute('data-layer')).toBe('outerMaterial');
    expect(root.textContent).toContain('Not to scale');
    select('foam');
    expect(root.querySelector('.technology-control[aria-pressed="true"]')?.getAttribute('data-technology')).toBe('foam');
    expect(root.querySelector('.layer.active')?.getAttribute('data-layer')).toBe('foam');
    expect(root.textContent).toContain('Fixture cushioning');
    expect(root.textContent).not.toContain('Private');
    select('construction');
    expect(root.querySelector('.layer-stack')).toBeNull();
    expect(root.querySelector('.construction-name')?.textContent).toContain('Fixture ball');
    expect(root.textContent).toContain('Fixture bonding');
    select('bladder');
    expect(root.querySelector('.layer.active')?.getAttribute('data-layer')).toBe('bladder');
  });
  it('omits missing and invalid specifications, including all-empty products', () => {
    const {fixture,root} = setup(publicSpecifications([
      {key:'foam',value:' '}, {key:'outerMaterial',value:'Duplicate'}, {key:'outerMaterial',value:'Duplicate'},
      {key:'bladder',value:'Only known layer'},
    ], 'en'));
    expect(root.querySelectorAll('.layer')).toHaveLength(1);
    expect(root.querySelector('.layer.active')?.getAttribute('data-layer')).toBe('bladder');
    fixture.componentRef.setInput('specs', []);
    fixture.detectChanges();
    expect(root.querySelector('.technology-section')).toBeNull();
  });
  it('resets selection for a new product and uses Arabic text and direction', () => {
    const {fixture,root,select} = setup();
    select('bladder');
    fixture.componentRef.setInput('productSlug', 'new-ball');
    fixture.componentRef.setInput('locale', 'ar');
    fixture.componentRef.setInput('specs', publicSpecifications([
      {key:'outerMaterial',value:'خامة تجريبية'},
      {key:'construction',value:'طريقة تجريبية'},
    ], 'ar'));
    fixture.detectChanges();
    expect(root.querySelector('.technology-section')?.getAttribute('dir')).toBe('rtl');
    expect(root.querySelector('.layer.active')?.getAttribute('data-layer')).toBe('outerMaterial');
    expect(root.textContent).toContain('خامة تجريبية');
    expect(root.textContent).toContain('رسم توضيحي تخطيطي');
    expect(root.textContent).not.toContain('Fixture bladder');
  });
});
