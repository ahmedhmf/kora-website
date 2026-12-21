import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { StorefrontLanguage } from './storefront-language';
import { publicFaqs } from './public-faqs';

@Component({
  selector: 'app-product-faq',
  template: `
    @if (faqs().length) {
      <section class="product-faq" aria-labelledby="product-faq-heading">
        <h2 id="product-faq-heading">{{lang.pick('Product FAQs & care guidance', 'الأسئلة الشائعة والعناية بالمنتج')}}</h2>
        @for (faq of faqs(); track faq.key) {
          <details [attr.data-faq]="faq.key">
            <summary><span>{{faq.question}}</span><span class="indicator" aria-hidden="true"></span></summary>
            <p dir="auto">{{faq.answer}}</p>
          </details>
        }
      </section>
    }
  `,
  styles: `
    :host { display: block; }
    .product-faq { margin-block-start: clamp(1.5rem, 3vw, 2.5rem); padding: clamp(1.25rem, 3vw, 2.5rem); background: white; border: 1px solid #d5dfe6; }
    h2 { font-size: clamp(1.45rem, 2.5vw, 2rem); margin-block-end: 1rem; line-height: 1.4; }
    details { border-block-start: 1px solid #d5dfe6; }
    details:last-child { border-block-end: 1px solid #d5dfe6; }
    summary { display: flex; justify-content: space-between; align-items: center; gap: .75rem; min-height: 48px; padding-block: .9rem; font-weight: 700; cursor: pointer; list-style: none; line-height: 1.5; overflow-wrap: anywhere; }
    summary::-webkit-details-marker { display: none; }
    summary:focus-visible { outline: 2px solid var(--store-accent); outline-offset: 3px; }
    .indicator { flex: 0 0 1rem; position: relative; height: 1rem; color: var(--store-accent); }
    .indicator::before, .indicator::after { content: ''; position: absolute; background: currentColor; inset: calc(50% - 1px) 0 auto; height: 2px; }
    .indicator::after { transform: rotate(90deg); }
    details[open] .indicator::after { transform: none; }
    p { white-space: pre-line; overflow-wrap: anywhere; max-width: 80ch; line-height: 1.75; color: #354d63; padding-block-end: 1.15rem; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductFaq {
  protected readonly lang = inject(StorefrontLanguage);
  readonly answers = input<unknown>();
  protected readonly faqs = computed(() => publicFaqs(this.answers(), this.lang.locale()));
}
