/** A small, dependency-free perspective camera for the Arena's decorative scene.
 * World coordinates are metres: x across pitch, y above turf, z ahead of camera.
 * Product photographs are presentation-size billboards, not to-scale 3D models.
 */
export interface Point3 { x: number; y: number; z: number; }
export interface Point2 { x: number; y: number; depth: number; }
export interface PitchCamera { width: number; height: number; focal: number; eye: number; tilt: number; }

export function groundCamera(width: number, height: number): PitchCamera {
  // A low camera looking down the pitch with a wide, slightly downward lens.
  return {width, height, focal: height * .88, eye: .85, tilt: Math.PI / 180 * 4};
}

export function project(camera: PitchCamera, point: Point3): Point2 | null {
  const relativeY = point.y - camera.eye;
  const cos = Math.cos(camera.tilt), sin = Math.sin(camera.tilt);
  const depth = point.z * cos - relativeY * sin;
  if (depth <= .12) return null;
  return {
    x: camera.width / 2 + camera.focal * point.x / depth,
    y: camera.height * .5 - camera.focal * (relativeY * cos + point.z * sin) / depth,
    depth,
  };
}

export function horizon(camera: PitchCamera): number {
  return camera.height * .5 - camera.focal * Math.tan(camera.tilt);
}

/** Draw only when the stage is resized. All art is generated locally from
 * projected field geometry; no external stadium assets or render loop.
 */
export function drawPitch(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  const camera = groundCamera(width, height);
  const h = horizon(camera);
  const point = (x: number, y: number, z: number): Point3 => ({x,y,z});
  const polygon = (points: Point3[], fill: string, stroke?: string, lineWidth = 1) => {
    const screen = points.map(p => project(camera,p));
    if (screen.some(p => !p)) return;
    ctx.beginPath();
    screen.forEach((p,i) => i ? ctx.lineTo(p!.x,p!.y) : ctx.moveTo(p!.x,p!.y));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) { ctx.strokeStyle=stroke; ctx.lineWidth=lineWidth; ctx.stroke(); }
  };
  const line = (points: Point3[], color: string, thickness = 1) => {
    const screen = points.map(p=>project(camera,p));
    if (screen.some(p=>!p)) return;
    ctx.beginPath();
    screen.forEach((p,i)=>i?ctx.lineTo(p!.x,p!.y):ctx.moveTo(p!.x,p!.y));
    ctx.strokeStyle=color;ctx.lineWidth=thickness;ctx.stroke();
  };
  const groundRect = (x1:number,z1:number,x2:number,z2:number,color:string) =>
    polygon([point(x1,0,z1),point(x2,0,z1),point(x2,0,z2),point(x1,0,z2)],color);
  // Sky, atmospheric glow and architectural tiers behind the field.
  const sky=ctx.createLinearGradient(0,0,0,h);
  sky.addColorStop(0,'#080e13');sky.addColorStop(.58,'#172a30');sky.addColorStop(1,'#45615a');
  ctx.fillStyle=sky;ctx.fillRect(0,0,width,height);
  const haze=ctx.createRadialGradient(width*.54,h*.84,0,width*.54,h*.84,width*.58);
  haze.addColorStop(0,'#a5c2a233');haze.addColorStop(1,'#a5c2a200');
  ctx.fillStyle=haze;ctx.fillRect(0,0,width,h);
  // Far grandstand: stepped terraces in world space, not an aerial field image.
  for(let tier=5;tier>=0;tier--){
    const z=111+tier*2.7,y=tier*2.25;
    polygon([point(-49,y,z),point(49,y,z),point(49,y+2.25,z+2.7),point(-49,y+2.25,z+2.7)],
      tier%2?'#263c3c':'#1c3032','#71827b54',.65);
    for(let x=-46;x<46;x+=4.5) {
      line([point(x,y+.3,z+.3),point(x,y+1.9,z+2.4)],'#a5b4ac22',1);
    }
  }
  // Side terraces lead towards the same vanishing point.
  for(const sign of [-1,1]){
    for(let tier=4;tier>=0;tier--){
      const x=sign*(39+tier*2.6), outer=sign*(41.6+tier*2.6), y=tier*2;
      polygon([point(x,y,5),point(x,y,111),point(outer,y+2,111),point(outer,y+2,5)],
        tier%2?'#1e3032':'#152529','#62766b55',.8);
    }
  }
  // Floodlights: soft falloff around small, distant fixtures. Never flash.
  for(const side of [.12,.88]){
    const x=width*side,y=h*.38,r=Math.max(width*.16,height*.22);
    const glow=ctx.createRadialGradient(x,y,0,x,y,r);
    glow.addColorStop(0,'#e4f8e98c');glow.addColorStop(.11,'#c7ebd34d');glow.addColorStop(.43,'#a1c8b315');glow.addColorStop(1,'#a1c8b300');
    ctx.fillStyle=glow;ctx.fillRect(x-r,y-r,r*2,r*2);
    ctx.strokeStyle='#a0b7ad48';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,h+height*.015);ctx.stroke();
    ctx.fillStyle='#e7f9ec';
    for(let i=0;i<5;i++)ctx.fillRect(x+(i-2)*5,y,3,2);
  }
  // Pitch plane extends beyond the foreground and width of the camera frustum.
  const grass=ctx.createLinearGradient(0,h,0,height);
  grass.addColorStop(0,'#263f2e');grass.addColorStop(.38,'#25482e');grass.addColorStop(1,'#142d1c');
  ctx.fillStyle=grass;ctx.fillRect(0,h, width,height-h);
  // Alternating mowing bands recede into depth; the camera sits just outside
  // the near goal line. Markings use a 68 x 105 metre field.
  for(let z=1.5,i=0;z<106.5;z+=7,i++){
    groundRect(-34,z,34,Math.min(z+7,106.5),i%2?'#486b3333':'#0a1c1133');
  }
  // A seeded, bounded turf texture. Foreground blades are larger, distant
  // texture collapses to grain instead of drawing thousands of tiny shapes.
  let seed=134129;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<4800;i++){
    const x=random()*width,t=random(),y=h+(height-h)*t;
    const length=.25+t*t*height*.008;
    ctx.strokeStyle=i%4===0?'#99b47730':i%3===0?'#0c241966':'#78975a3b';
    ctx.lineWidth=.6+t*.7;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(random()-.5)*length,y-length);ctx.stroke();
  }
  // Paint as world-space polygons rather than constant-width screen lines.
  const marking='#dcebd4bc', half=.065;
  const across=(x1:number,x2:number,z:number)=>groundRect(x1,z-half,x2,z+half,marking);
  const along=(x:number,z1:number,z2:number)=>groundRect(x-half,z1,x+half,z2,marking);
  across(-34,34,1.5);across(-34,34,106.5);along(-34,1.5,106.5);along(34,1.5,106.5);
  across(-34,34,54);
  for(const [z,direction] of [[1.5,1],[106.5,-1]]){
    const box=z+16.5*direction, six=z+5.5*direction;
    across(-20.16,20.16,box);along(-20.16,Math.min(z,box),Math.max(z,box));along(20.16,Math.min(z,box),Math.max(z,box));
    across(-9.16,9.16,six);along(-9.16,Math.min(z,six),Math.max(z,six));along(9.16,Math.min(z,six),Math.max(z,six));
  }
  const circle=Array.from({length:65},(_,i)=>point(Math.cos(i*Math.PI/32)*9.15,0,54+Math.sin(i*Math.PI/32)*9.15));
  line(circle,'#e1edd4a1',.8);
  // Far goal, posts and crossbar at their physical coordinates.
  line([point(-3.66,0,106.5),point(-3.66,2.44,106.5),point(3.66,2.44,106.5),point(3.66,0,106.5)],'#eff5e4d9',1.25);
  const mist=ctx.createLinearGradient(0,h-height*.025,0,h+height*.12);
  mist.addColorStop(0,'#b4c6b600');mist.addColorStop(.24,'#b4c6b62c');mist.addColorStop(1,'#b4c6b600');
  ctx.fillStyle=mist;ctx.fillRect(0,h-height*.025,width,height*.145);
  const vignette=ctx.createRadialGradient(width*.5,height*.56,height*.1,width*.5,height*.56,Math.max(width,height)*.66);
  vignette.addColorStop(0,'#040c0b00');vignette.addColorStop(1,'#040c0bb8');
  ctx.fillStyle=vignette;ctx.fillRect(0,0,width,height);
}
