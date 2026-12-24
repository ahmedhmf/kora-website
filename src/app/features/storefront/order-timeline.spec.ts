import { orderTimeline } from './order-timeline';
describe('order timeline',()=>{
  it('shows confirmed and does not invent shipping dates',()=>{
    expect(orderTimeline({status:'confirmed',shipmentStatus:null})[0]).toEqual({key:'confirmed',state:'current'});
    expect(orderTimeline({status:'confirmed',shipmentStatus:null}).slice(1).every(step=>step.state==='pending')).toBe(true);
  });
  it('does not imply delivery when out for delivery',()=>{
    const steps=orderTimeline({status:'fulfilled',shipmentStatus:'out_for_delivery'});
    expect(steps.find(s=>s.key==='out_for_delivery')?.state).toBe('current');
    expect(steps.find(s=>s.key==='delivered')?.state).toBe('pending');
  });
  it('skips an unrecorded optional milestone on direct delivery',()=>{
    const steps=orderTimeline({status:'fulfilled',shipmentStatus:'delivered'});
    expect(steps.some(s=>s.key==='out_for_delivery')).toBe(false);
    expect(steps.at(-1)?.key).toBe('delivered');
  });
  it('stops future stages on failure, cancellation or expiry',()=>{
    expect(orderTimeline({status:'fulfilled',shipmentStatus:'failed'}).map(s=>s.key)).toEqual(['confirmed','packed','dispatched','failed']);
    expect(orderTimeline({status:'cancelled',shipmentStatus:null})).toEqual([{key:'cancelled',state:'exception'}]);
    expect(orderTimeline({status:'expired',shipmentStatus:null})).toEqual([{key:'expired',state:'exception'}]);
  });
});
