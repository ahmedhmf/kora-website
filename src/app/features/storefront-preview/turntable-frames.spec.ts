import { describe, expect, it } from 'vitest';
import { ProductMedia } from '../storefront/storefront.models';
import { resolveTurntable, wrappedFrame } from './turntable-frames';

const frames: ProductMedia[] = Array.from({length:24},(_,i)=>({id:String(i),path:'/fixture/'+i,alt:'',primary:i===0}));
const definition = {label:{en:'White size 5',ar:'أبيض مقاس ٥'},ids:frames.map(f=>f.id)};
describe('verified turntable sequences',()=>{
  it('uses the curated order even when API media order differs',()=>{
    expect(resolveTurntable([...frames].reverse(),definition)).toEqual(frames);
  });
  it('never classifies a small, duplicate, hidden or unlabelled sequence as a spin',()=>{
    expect(resolveTurntable(frames,undefined)).toBeNull();
    expect(resolveTurntable(frames,{...definition,ids:definition.ids.slice(0,2)})).toBeNull();
    expect(resolveTurntable(frames,{...definition,ids:[...definition.ids,'0']})).toBeNull();
    expect(resolveTurntable(frames.slice(1),definition)).toBeNull();
    expect(resolveTurntable(frames,{...definition,label:{en:'',ar:'أبيض'}})).toBeNull();
  });
  it('wraps in both rotation directions',()=>{
    expect(wrappedFrame(23,1,24)).toBe(0);
    expect(wrappedFrame(0,-1,24)).toBe(23);
    expect(wrappedFrame(3,-53,24)).toBe(22);
    expect(wrappedFrame(1,1,0)).toBe(0);
  });
});
