import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { StorefrontLanguage } from './storefront-language';
import { StorefrontSeo } from './storefront-seo';

@Component({
  selector: 'app-storefront-pending',
  imports: [RouterLink],
  template: `
    <section class="page">
      <h1>{{ heading() }}</h1>
      <p>{{ lang.pick('This service is not available yet.', 'هذه الخدمة غير متاحة حالياً.') }}</p>
      <a [routerLink]="lang.shopPath()">{{ lang.pick('Back to shop', 'العودة إلى المتجر') }}</a>
    </section>
  `,
  styleUrl: './pending-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PendingPage {
  protected readonly lang = inject(StorefrontLanguage);
  private readonly page = inject(ActivatedRoute).snapshot.data['page'];
  private readonly seo = inject(StorefrontSeo);
  constructor() {
    effect(() => this.seo.update(this.heading() + ' | KORA®', '', false));
  }
  protected heading(): string {
    switch (this.page) {
      case 'cart':
        return this.lang.pick('Cart', 'السلة');
      case 'checkout':
        return this.lang.pick('Checkout', 'إتمام الطلب');
      default:
        return this.lang.pick('Order tracking', 'تتبع الطلب');
    }
  }
}
