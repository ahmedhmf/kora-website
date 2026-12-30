import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, input, output, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { StorefrontApi, StoreError, storeError } from '../storefront/storefront-api';
import { StorefrontMedia } from '../storefront/storefront-media';
import { ProductSummary, StoreLocale } from '../storefront/storefront.models';
import { formatEgp } from '../storefront/storefront-format';
import { errorMessage } from '../storefront/storefront-errors';
import { AdvisorCatalog, AdvisorMatch, BallSport, advisorOptions, loadAdvisorCatalog, parseAdvisorBudget, recommendBalls } from './ball-advisor-engine';

@Component({
  selector:'app-ball-advisor',
  imports:[RouterLink,StorefrontMedia],
  templateUrl:'./ball-advisor.html',
  styleUrl:'./ball-advisor.scss',
  changeDetection:ChangeDetectionStrategy.OnPush,
})
export class BallAdvisor {
  readonly locale=input.required<StoreLocale>();
  readonly dismissed=output<void>();
  readonly shop=output<{item:ProductSummary;variantId:number;priceMinor:number}>();
  private readonly api=inject(StorefrontApi);
  private readonly dialog=viewChild<ElementRef<HTMLDialogElement>>('dialog');
  private readonly heading=viewChild<ElementRef<HTMLElement>>('heading');
  protected readonly step=signal(1);
  protected readonly sport=signal<BallSport|null>(null);
  protected readonly use=signal('');
  protected readonly surface=signal('');
  protected readonly size=signal('');
  protected readonly budget=signal('');
  private readonly reload=signal(0);
  protected readonly catalog=signal<AdvisorCatalog|null>(null);
  protected readonly loading=signal(false);
  protected readonly error=signal<StoreError|null>(null);
  protected readonly budgetMinor=computed(()=>parseAdvisorBudget(this.budget()));
  protected readonly useOptions=computed(()=>advisorOptions(this.catalog()?.products??[],'intendedUse'));
  protected readonly surfaceOptions=computed(()=>advisorOptions(this.catalog()?.products??[],'playingSurface'));
  protected readonly sizeOptions=computed(()=>advisorOptions(this.catalog()?.products??[],'size'));
  protected readonly matches=computed(()=>recommendBalls(this.catalog()?.products??[],{
    use:this.use(),surface:this.surface(),size:this.size(),budgetMinor:this.budgetMinor()??null,
  }));

  constructor(){
    afterNextRender(()=>this.dialog()?.nativeElement.showModal());
    inject(DestroyRef).onDestroy(()=>{const dialog=this.dialog()?.nativeElement;if(dialog?.open)dialog.close();});
    effect(cleanup=>{
      const sport=this.sport(),locale=this.locale();this.reload();
      if(!sport)return;
      this.loading.set(true);this.error.set(null);this.catalog.set(null);
      const sub=loadAdvisorCatalog(this.api,sport,locale).subscribe({
        next:catalog=>{this.catalog.set(catalog);this.loading.set(false);},
        error:error=>{this.error.set(storeError(error));this.loading.set(false);},
      });
      cleanup(()=>sub.unsubscribe());
    });
  }
  protected t(en:string,ar:string):string{return this.locale()==='ar'?ar:en;}
  protected money(minor:number):string{return formatEgp(minor,this.locale());}
  protected number(value:number):string{return new Intl.NumberFormat(this.t('en-EG','ar-EG')).format(value);}
  protected productPath(slug:string):string{return this.t('/shop-preview/','/ar/shop-preview/')+slug;}
  protected errorText(error:StoreError):string{return this.t(...errorMessage(error));}
  protected chooseSport(sport:BallSport):void{
    this.clear();this.sport.set(sport);this.go(2);
  }
  protected go(step:number):void{
    if(step===1){this.sport.set(null);this.catalog.set(null);this.error.set(null);this.loading.set(false);this.clear();}
    if(step===4 && this.budgetMinor()===undefined)return;
    this.step.set(step);this.heading()?.nativeElement.focus();
  }
  protected retry():void{this.clear();this.reload.update(n=>n+1);}
  private clear():void{this.use.set('');this.surface.set('');this.size.set('');this.budget.set('');}
  protected chooseMatch(match:AdvisorMatch):void {
    const {item,detail,variant}=match;
    this.dismissNative();
    this.shop.emit({item:{...item,name:detail.name,shortDescription:detail.shortDescription},variantId:variant.productId,priceMinor:variant.price.amountMinor});
  }
  private dismissNative():void{const dialog=this.dialog()?.nativeElement;if(dialog?.open)dialog.close();}
  protected close():void{this.dismissNative();this.dismissed.emit();}
  protected cancel(event:Event):void{event.preventDefault();this.close();}
  protected backdrop(event:MouseEvent):void{if(event.target===this.dialog()?.nativeElement)this.close();}
}
