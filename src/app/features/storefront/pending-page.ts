import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { StorefrontLanguage } from './storefront-language';

@Component({
  selector: 'app-storefront-pending',
  imports: [RouterLink],
  template: `
    <section class="page">
      <h1>{{ heading() }}</h1>
      <p>{{ lang.pick('This service is not available yet.', 'هذه الخدمة غير متاحة حالياً.') }}</p>
      <a routerLink="/shop">{{ lang.pick('Back to shop', 'العودة إلى المتجر') }}</a>
    </section>
  `,
  styleUrl: './pending-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PendingPage {
  protected readonly lang = inject(StorefrontLanguage);
  private readonly page = inject(ActivatedRoute).snapshot.data['page'];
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
