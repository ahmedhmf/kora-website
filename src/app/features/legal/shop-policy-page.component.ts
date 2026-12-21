import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { SHOP_POLICY_COPY, ShopPolicyKind, ShopPolicyLocale } from './shop-policy-content';

@Component({
  selector: 'app-shop-policy-page',
  imports: [RouterLink],
  templateUrl: './shop-policy-page.component.html',
  styleUrl: './shop-policy-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShopPolicyPageComponent {
  private readonly data = inject(ActivatedRoute).snapshot.data;
  readonly locale = this.data['language'] as ShopPolicyLocale;
  readonly kind = this.data['policy'] as ShopPolicyKind;
  readonly arabic = this.locale === 'ar';
  readonly prefix = this.arabic ? '/ar' : '';
  readonly copy = SHOP_POLICY_COPY[this.kind][this.locale];
  readonly alternate = (this.arabic ? '' : '/ar') + '/' + this.kind + '-policy';
  pick(en: string, ar: string): string { return this.arabic ? ar : en; }
}
