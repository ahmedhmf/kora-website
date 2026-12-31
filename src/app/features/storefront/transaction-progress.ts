import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { StorefrontLanguage } from './storefront-language';

@Component({
  selector: 'app-transaction-progress',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol [attr.aria-label]="lang.pick('Order progress','مراحل الطلب')">
      <li [attr.aria-current]="step() === 'cart' ? 'step' : null" [class.complete]="step() === 'checkout'">
        <span aria-hidden="true">{{ step() === 'checkout' ? '✓' : lang.pick('1','١') }}</span>{{ lang.pick('Cart','السلة') }}
      </li>
      <li [attr.aria-current]="step() === 'checkout' ? 'step' : null"><span aria-hidden="true">{{ lang.pick('2','٢') }}</span>{{ lang.pick('Checkout','إتمام الطلب') }}</li>
      <li><span aria-hidden="true">{{ lang.pick('3','٣') }}</span>{{ lang.pick('Order','الطلب') }}</li>
    </ol>
  `,
  styles: `
    :host {display:block;margin-block-end:clamp(1rem,3vw,2rem);}
    ol {display:flex;align-items:center;gap:clamp(.3rem,2vw,1.5rem);list-style:none;padding:0;margin:0;color:#52675f;flex-wrap:wrap;}
    li {display:flex;align-items:center;gap:.45rem;font-size:clamp(.77rem,1.5vw,.95rem);font-weight:600;}
    li:not(:last-child)::after {content:'';width:clamp(.5rem,3vw,2rem);height:1px;background:#a5b5ab;margin-inline-start:.35rem;}
    li span {display:grid;place-items:center;width:26px;height:26px;border:1px solid #879e91;border-radius:50%;font-weight:700;}
    li[aria-current] {color:#122723;}
    li[aria-current] span {background:#142424;color:white;border-color:#142424;}
    li.complete span {background:#dce9df;color:#244b36;border-color:#789787;}
  `,
})
export class TransactionProgress {
  readonly step = input.required<'cart'|'checkout'>();
  protected readonly lang = inject(StorefrontLanguage);
}
