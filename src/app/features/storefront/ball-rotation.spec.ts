import { RotationPlayer,validRotation } from './ball-rotation';
describe('ball rotation playback',()=>{
  it('pauses on the exact frame, resumes, loops and cancels timers',()=>{
    vi.useFakeTimers();
    try{
      const draw=vi.fn(),player=new RotationPlayer([100,200,300],draw);
      player.start();vi.advanceTimersByTime(100);expect(draw).toHaveBeenLastCalledWith(1);
      player.stop();vi.advanceTimersByTime(5000);expect(draw).toHaveBeenCalledTimes(1);
      player.start();vi.advanceTimersByTime(199);expect(draw).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(1);expect(draw).toHaveBeenLastCalledWith(2);
      vi.advanceTimersByTime(300);expect(draw).toHaveBeenLastCalledWith(0);
      player.stop();expect(vi.getTimerCount()).toBe(0);
    }finally{vi.useRealTimers();}
  });
  it('rejects invalid metadata and unbounded atlases',()=>{
    const r={id:'fixture',path:'/storefront/v1/products/ball/rotation/fixture',width:100,height:100,columns:2,delays:[100,200]};
    expect(validRotation(r)).toBe(true);
    expect(validRotation({...r,columns:180})).toBe(false);
    expect(validRotation({...r,delays:[100,0]})).toBe(false);
    expect(validRotation({...r,path:'/private'})).toBe(false);
  });
});
