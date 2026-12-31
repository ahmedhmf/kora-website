import { describe, expect, it } from 'vitest';
import { groundCamera, horizon, project } from './pitch-camera';

describe('pitch-level perspective', () => {
  it('uses a low camera and projects distant ground towards the horizon', () => {
    const camera=groundCamera(1400,650);
    expect(camera.eye).toBeLessThan(1);
    const near=project(camera,{x:0,y:0,z:2})!;
    const far=project(camera,{x:0,y:0,z:100})!;
    expect(near.y).toBeGreaterThan(far.y);
    expect(far.y).toBeGreaterThan(horizon(camera));
    expect(far.y-horizon(camera)).toBeLessThan(10);
    expect(near.x).toBe(700);
  });
  it('converges parallel pitch markings and rejects points behind the camera', () => {
    const camera=groundCamera(320,460);
    const near=project(camera,{x:1,y:0,z:3})!;
    const far=project(camera,{x:1,y:0,z:30})!;
    expect(near.x-camera.width/2).toBeGreaterThan(far.x-camera.width/2);
    expect(project(camera,{x:0,y:0,z:-1})).toBeNull();
    expect(horizon(camera)).toBeGreaterThan(camera.height*.4);
    expect(horizon(camera)).toBeLessThan(camera.height*.5);
  });
});
