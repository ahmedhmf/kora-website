import { DOCUMENT, isPlatformBrowser, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, input, PLATFORM_ID, signal, viewChild, afterNextRender, DestroyRef } from '@angular/core';
import { StorefrontApi } from './storefront-api';
import { BallRotation } from './storefront.models';
import { RotationPlayer, validRotation } from './ball-rotation';
import { StorefrontLanguage } from './storefront-language';

@Component({
  selector: 'app-store-media',
  host:{'(pointerenter)':'enter($event)','(pointerleave)':'leave()','(pointercancel)':'leave()'},
  template: `
    @if (rotationMeta();as asset) {
      <canvas #rotationCanvas class="rotation-frame" [hidden]="!rotationReady()" [attr.role]="alt()?'img':null" [attr.aria-label]="alt()||null" [attr.aria-hidden]="alt()?null:'true'"></canvas>
      @if(!rotationReady() && posterFailed()!==asset.url){
        <img class="rotation-poster" [src]="asset.url+'/poster'" [width]="asset.width" [height]="asset.height" [alt]="alt()"
          [attr.loading]="eager()?'eager':'lazy'" decoding="async" crossorigin="anonymous" referrerpolicy="no-referrer" (error)="posterFailed.set(asset.url)"/>
      }
    }
    @if (!rotationReady() && (!rotationMeta() || posterFailed()===rotationMeta()?.url)) {
    @if (url(); as src) {
      @if (failed() !== src) {
        <img
          [src]="src"
          [attr.srcset]="srcset()"
          [attr.sizes]="srcset() ? sizes() : null"
          [attr.width]="dimensions()?.width ?? null"
          [attr.height]="dimensions()?.height ?? null"
          [alt]="alt()"
          [attr.loading]="eager() ? 'eager' : 'lazy'"
          [attr.fetchpriority]="eager() ? 'high' : 'auto'"
          decoding="async"
          crossorigin="anonymous"
          referrerpolicy="no-referrer"
          (error)="onError(src,$event)"
        />
      } @else {
        <ng-container *ngTemplateOutlet="fallback" />
      }
    } @else {
      <ng-container *ngTemplateOutlet="fallback" />
    }
    }
    <ng-template #fallback>
      <div
        class="fallback"
        [attr.role]="alt() ? 'img' : null"
        [attr.aria-label]="alt() ? lang.pick('Image unavailable', 'الصورة غير متاحة') : null"
      >
        <img src="/assets/kora/Logomark.svg" alt="" aria-hidden="true" />
      </div>
    </ng-template>
  `,
  imports: [NgTemplateOutlet],
  styles: `
    :host {
      display: block;
      width: 100%;
      height: 100%;
      min-width: 0;
      min-height: 0;
    }
    img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: contain;
    }
    canvas.rotation-frame {display:block;width:100%;height:100%;object-fit:contain;}
    canvas.rotation-frame[hidden] {display:none;}
    .fallback {
      display: grid;
      place-items: center;
      width: 100%;
      height: 100%;
    }
    .fallback img {
      width: 24%;
      max-width: 74px;
      height: auto;
      opacity: 0.24;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StorefrontMedia {
  private readonly api = inject(StorefrontApi);
  protected readonly lang = inject(StorefrontLanguage);
  readonly path = input<string | null>(null);
  readonly alt = input('');
  readonly eager = input(false);
  readonly width = input<number | undefined>();
  readonly height = input<number | undefined>();
  readonly sizes = input('100vw');
  readonly rotation=input<BallRotation|null|undefined>();
  protected readonly rotationReady=signal(false);
  protected readonly posterFailed=signal<string|null>(null);
  private readonly canvas=viewChild<ElementRef<HTMLCanvasElement>>('rotationCanvas');
  private readonly browser=isPlatformBrowser(inject(PLATFORM_ID));
  private readonly doc=inject(DOCUMENT);
  private readonly host=inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly active=signal(false);
  private readonly requested=signal<string|null>(null);
  private player?:RotationPlayer;
  private reducedMotion=false;
  protected readonly rotationMeta=computed(()=>{
    const r=this.rotation();
    if(!validRotation(r))return null;
    try{return {...r,url:this.api.rotation(r.path)};}catch{return null;}
  });
  constructor(){
    // Load only the first frame initially. The larger frame sheet is requested
    // on actual interaction, keeping mobile and multi-ball lineups lightweight.
    effect(onCleanup=>{
      const asset=this.rotationMeta(),canvas=this.canvas()?.nativeElement,requested=this.requested();
      this.rotationReady.set(false);
      if(!this.browser||!asset||!canvas||requested!==asset.url)return;
      const image=new Image();let disposed=false;
      image.crossOrigin='anonymous';image.referrerPolicy='no-referrer';
      image.onload=()=>{
        if(disposed||image.naturalWidth!==asset.width*asset.columns||image.naturalHeight!==asset.height*Math.ceil(asset.delays.length/asset.columns))return;
        try{
          canvas.width=asset.width;canvas.height=asset.height;
          const ctx=canvas.getContext('2d');if(!ctx)return;
          const draw=(i:number)=>{
            ctx.clearRect(0,0,asset.width,asset.height);
            ctx.drawImage(image,(i%asset.columns)*asset.width,Math.floor(i/asset.columns)*asset.height,asset.width,asset.height,0,0,asset.width,asset.height);
            canvas.dataset['frame']=String(i);
          };
          draw(0);this.player=new RotationPlayer(asset.delays,draw);this.rotationReady.set(true);
          if(this.active()&&!this.reducedMotion&&!this.doc.hidden)this.player.start();
        }catch{/* Keep the poster on unsupported or failed canvas decode. */}
      };
      image.onerror=()=>{if(!disposed)this.requested.set(null);};
      image.src=asset.url;
      onCleanup(()=>{disposed=true;image.onload=null;image.onerror=null;this.player?.stop();this.player=undefined;});
    });
    const destroy=inject(DestroyRef);
    afterNextRender(()=>{
      const view=this.doc.defaultView;if(!view)return;
      const preference=view.matchMedia?.('(prefers-reduced-motion: reduce)');
      const motion=()=>{this.reducedMotion=!!preference?.matches;if(this.reducedMotion)this.leave();};
      motion();preference?.addEventListener?.('change',motion);
      const visibility=()=>{if(this.doc.hidden)this.leave();};
      this.doc.addEventListener('visibilitychange',visibility);
      const interactive=this.host.nativeElement.closest('a,button');
      const focus=()=>{if(interactive?.matches(':focus-visible'))this.play();};
      const blur=()=>this.leave();
      interactive?.addEventListener('focus',focus);interactive?.addEventListener('blur',blur);
      destroy.onDestroy(()=>{preference?.removeEventListener?.('change',motion);this.doc.removeEventListener('visibilitychange',visibility);
        interactive?.removeEventListener('focus',focus);interactive?.removeEventListener('blur',blur);this.player?.stop();});
    });
  }
  private play(){
    const asset=this.rotationMeta();if(!asset||this.reducedMotion||this.doc.hidden)return;
    this.active.set(true);this.requested.set(asset.url);this.player?.start();
  }
  enter(event:PointerEvent){if(event.pointerType!=='touch')this.play();}
  leave(){this.active.set(false);this.player?.stop();}

  private readonly failedVariant = signal<string | null>(null);
  protected readonly dimensions = computed(() => {
    const width=this.width(),height=this.height();
    return typeof width==='number' && typeof height==='number' && Number.isInteger(width) && Number.isInteger(height)
      && width>=64 && width<=2400 && height>=64 && height<=2400 ? {width,height} : null;
  });
  protected readonly srcset = computed(() => {
    const url=this.url(),dims=this.dimensions();
    if(!url||!dims||this.failedVariant()===url)return null;
    const candidates=[320,640,960,1280].filter(w=>w<dims.width).map(w=>url+'?w='+w+' '+w+'w');
    return candidates.length ? [...candidates,url+' '+dims.width+'w'].join(', ') : null;
  });
  protected onError(src:string,event:Event) {
    const current=(event.target as HTMLImageElement | null)?.currentSrc;
    // Retry with the approved original if a resized URL fails, including
    // mixed frontend/backend deployments and a temporarily busy resize worker.
    if(this.srcset() && current && current!==src){this.failedVariant.set(src);return;}
    this.failed.set(src);
  }
  protected readonly failed = signal<string | null>(null);
  protected readonly url = computed(() => {
    const path = this.path();
    if (!path) return null;
    try {
      return this.api.image(path);
    } catch {
      return null;
    }
  });
}
