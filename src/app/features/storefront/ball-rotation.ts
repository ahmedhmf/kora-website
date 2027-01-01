import { BallRotation } from './storefront.models';

export function validRotation(r:BallRotation|null|undefined):r is BallRotation {
  return !!r&&typeof r.id==='string'&&typeof r.path==='string'&&r.path.endsWith('/rotation/'+r.id)&&
    Number.isInteger(r.width)&&r.width>=64&&r.width<=384&&Number.isInteger(r.height)&&r.height>=64&&r.height<=384&&
    Array.isArray(r.delays)&&r.delays.length>=2&&r.delays.length<=180&&r.delays.every(d=>Number.isInteger(d)&&d>=20&&d<=10000)&&
    Number.isInteger(r.columns)&&r.columns>=1&&r.columns<=r.delays.length&&
    r.width*r.columns<=2880&&r.height*Math.ceil(r.delays.length/r.columns)<=2880;
}

// Stopping cancels the pending advance but deliberately leaves the displayed
// frame intact. Resuming starts from that same frame, not frame zero.
export class RotationPlayer {
  private timer:ReturnType<typeof setTimeout>|undefined;
  private running=false;
  private frame=0;
  constructor(private readonly delays:readonly number[],private readonly draw:(index:number)=>void){}
  start(){
    if(this.running)return;
    this.running=true;this.schedule();
  }
  stop(){
    this.running=false;
    if(this.timer!==undefined)clearTimeout(this.timer);
    this.timer=undefined;
  }
  private schedule(){
    this.timer=setTimeout(()=>{
      if(!this.running)return;
      this.frame=(this.frame+1)%this.delays.length;this.draw(this.frame);
      if(this.running)this.schedule();
    },this.delays[this.frame]);
  }
}
