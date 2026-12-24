import { TrackingResponse } from './storefront.models';

export type TimelineStep = { key: string; state: 'complete'|'current'|'pending'|'exception'; date?: string };
type TimelineOrder = Pick<TrackingResponse,'status'|'shipmentStatus'|'shipmentMilestones'>;

// The API is the authority. Never invent dates or mark optional courier milestones as completed.
export function orderTimeline(order: TimelineOrder): TimelineStep[] {
  const sh=order.shipmentStatus, m=order.shipmentMilestones;
  const exception=order.status==='cancelled'||order.status==='expired'?order.status:
    sh==='failed'||sh==='returned'?sh:null;
  if(order.status==='awaiting_payment'||order.status==='expired'){
    return [{key:order.status,state:order.status==='expired'?'exception':'current'}];
  }
  if(order.status==='cancelled'){
    const steps:TimelineStep[]=[];
    if(m?.packedAt)steps.push({key:'confirmed',state:'complete'},{key:'packed',state:'complete',date:m.packedAt});
    return [...steps,{key:'cancelled',state:'exception'}];
  }
  if(order.status!=='confirmed'&&order.status!=='fulfilled')return [];
  const packed=!!m?.packedAt||['packed','dispatched','out_for_delivery','delivered','failed','returned'].includes(sh??'');
  const dispatched=!!m?.dispatchedAt||['dispatched','out_for_delivery','delivered','failed','returned'].includes(sh??'');
  const out=!!m?.outForDeliveryAt||sh==='out_for_delivery';
  const delivered=!!m?.deliveredAt||sh==='delivered';
  const steps:TimelineStep[]=[{key:'confirmed',state:packed?'complete':'current'}];
  if(packed||!exception)steps.push({key:'packed',state:sh==='packed'?'current':packed?'complete':'pending',date:m?.packedAt??undefined});
  if(dispatched||!exception)steps.push({key:'dispatched',state:sh==='dispatched'?'current':dispatched?'complete':'pending',date:m?.dispatchedAt??undefined});
  if(out||(!exception&&!delivered))steps.push({key:'out_for_delivery',state:sh==='out_for_delivery'?'current':out?'complete':'pending',date:m?.outForDeliveryAt??undefined});
  if(delivered||!exception)steps.push({key:'delivered',state:sh==='delivered'?'current':delivered?'complete':'pending',date:m?.deliveredAt??undefined});
  if(exception)steps.push({key:exception,state:'exception',date:exception==='returned'?m?.returnedAt??undefined:undefined});
  // Legacy fulfilled orders without a shipment do not imply dispatch or delivery.
  if(order.status==='fulfilled'&&!sh)return [{key:'fulfilled',state:'current'}];
  return steps;
}
