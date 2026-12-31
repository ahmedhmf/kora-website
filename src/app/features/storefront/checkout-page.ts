import { AnalyticsService, commerceItem } from '../../core/analytics/analytics.service';
import { afterNextRender, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, firstValueFrom, of, switchMap, timer, timeout } from 'rxjs';
import { StorefrontApi, StoreError, storeError } from './storefront-api';
import { StorefrontCart } from './storefront-cart';
import { StorefrontLanguage } from './storefront-language';
import { StorefrontSeo } from './storefront-seo';
import { CartReminderPanel, CartReminderCredential } from './cart-reminder';
import { CheckoutChallenge } from './checkout-challenge';
import {CustomerAccountApi,CustomerAddress} from './customer-account-api';
import { CheckoutSession } from './checkout-session';
import {
  Contact,
  checkoutKey,
  contactValid,
  normalPhone,
  orderBody,
  quoteFingerprint,
  quoteValid,
} from './checkout-policy';
import { PaymentMethod, QuoteRequest, QuoteResponse, ShippingRegionLabel } from './storefront.models';
import { ReferralCode,normalizeReferral } from './referral-code';
import { formatEgp } from './storefront-format';
import { TransactionProgress } from './transaction-progress';

@Component({
  selector: 'app-checkout-page',
  imports: [FormsModule, RouterLink, CheckoutChallenge, CartReminderPanel, TransactionProgress],
  templateUrl: './checkout-page.html',
  styleUrls: ['./checkout-page.scss','./premium-checkout.scss'],
})
export class CheckoutPage {
  readonly lang = inject(StorefrontLanguage);
  readonly premium = inject(ActivatedRoute).snapshot.data['premiumTransaction'] === true;
  shopPath(): string { return this.premium ? this.lang.pick('/shop-preview','/ar/shop-preview') : this.lang.shopPath(); }
  cartPath(): string { return this.premium ? '/cart-preview' : '/cart'; }
  readonly cart = inject(StorefrontCart);
  readonly session = inject(CheckoutSession);
  readonly account=inject(CustomerAccountApi);readonly savedAddresses=signal<CustomerAddress[]>([]);
  useAccount(){const p=this.account.profile();if(p){this.contact.update(c=>({...c,customerName:p.name,customerPhone:p.phone??'',customerEmail:p.email}));this.accepted.set(false);}}
  useAddress(id:string){const a=this.savedAddresses().find(x=>x.id===id);if(!a||!this.regions()?.includes(a.governorate))return;this.useAccount();this.contact.update(c=>({...c,customerName:a.recipientName,customerPhone:a.phone,shippingCity:a.city,shippingAddress:a.address}));this.governorate.set(a.governorate);this.accepted.set(false);}
  private readonly api = inject(StorefrontApi);
  private readonly router = inject(Router);
  private readonly seo = inject(StorefrontSeo);
  private readonly analytics = inject(AnalyticsService);
  private checkoutMeasured = false;
  private shippingMeasured = false;
  private paymentMeasured = false;
  readonly regions = signal<string[] | null>(null);
  private readonly regionLabels=signal<ShippingRegionLabel[]>([]);
  readonly regionOptions=computed(()=>{
    const labels=(this.regions()??[]).map(value=>{
      const metadata=this.regionLabels().find(r=>r?.value===value);
      const label=this.lang.locale()==='ar'?metadata?.nameAr:metadata?.nameEn;
      return {value,label:typeof label==='string'&&label.trim()&&label.length<=100?label:value};
    });
    return labels.map(r=>({...r,label:labels.filter(x=>x.label===r.label).length>1?r.label+' ('+r.value+')':r.label})).sort((a,b)=>a.label.localeCompare(b.label,this.lang.locale()));
  });
  readonly prepaidAvailable=signal(false);
  readonly paymentMethod=signal<PaymentMethod>('cod');
  selectPayment(method:PaymentMethod){
    if(this.busy() || (method==='prepaid' && !this.prepaidAvailable())) return;
    this.paymentMethod.set(method); this.accepted.set(false);
    this.paymentMeasured=false;
  }
  readonly regionError = signal<StoreError | null>(null);
  readonly governorate = signal('');
  readonly contact = signal<Contact>({
    customerName: '',
    customerPhone: '',
    customerEmail: '',
    shippingCity: '',
    shippingAddress: '',
  });
  readonly quote = signal<QuoteResponse | null>(null);
  readonly quoteError = signal<StoreError | null>(null);
  readonly quoting = signal(false);
  readonly accepted = signal(false);
  readonly challenge = signal('');
  readonly submitting = signal(false);
  readonly changed = signal(false);
  readonly attempted = signal(false);
  private readonly refreshKey = signal(0);
  private readonly regionReload = signal(0);
  private readonly referral=inject(ReferralCode);
  private readonly route=inject(ActivatedRoute);
  readonly affiliate=signal<string|null>(this.referral.read());
  readonly referralText=signal(this.affiliate()??'');
  readonly referralError=signal(false);
  readonly promotionsAvailable=signal(false);
  readonly bundlesAvailable=signal(false);
  readonly cartRecoveryAvailable=signal(false);
  private readonly reminder=inject(CartReminderCredential);
  readonly promotion=signal<string|null>(null);
  readonly promotionText=signal('');
  readonly promotionError=signal(false);
  applyPromotion(){
    const code=normalizeReferral(this.promotionText());
    if(!code){this.promotionError.set(true);return;}
    this.clearReferral();this.promotionError.set(false);this.promotion.set(code);this.promotionText.set(code);this.refresh();
  }
  clearPromotion(){this.promotion.set(null);this.promotionText.set('');this.promotionError.set(false);this.refresh();}

  applyReferral(){
    const code=normalizeReferral(this.referralText());
    if(!code){this.referralError.set(true);return;}
    this.clearPromotion();this.referralError.set(false);this.referral.set(code);this.affiliate.set(code);
    this.referralText.set(code);this.refresh();
  }
  clearReferral(){this.referral.set(null);this.affiliate.set(null);this.referralText.set('');this.referralError.set(false);this.refresh();}
  readonly request = computed<QuoteRequest>(() => ({
    items: this.cart.quoteItems(),
    governorate: this.governorate(),
    locale: this.lang.locale(),
    ...(this.affiliate()?{affiliateCode:this.affiliate()!}:(this.promotionsAvailable()||this.bundlesAvailable())?{promotionMode:true as const,...(this.promotion()?{promotionCode:this.promotion()!}:{})}:{}),
  }));
  readonly enabled = computed(() => !!this.regions()?.length);
  readonly busy = computed(() => this.submitting() || this.session.busy());
  readonly canPlace = computed(
    () =>
      !this.busy() &&
      !this.session.coolingDown() &&
      !this.session.uncertain() &&
      !this.quoting() &&
      !!this.quote() &&
      this.accepted() &&
      this.referralText().trim().toUpperCase() === (this.affiliate()??'') &&
      this.promotionText().trim().toUpperCase() === (this.promotion()??'') &&
      !!this.challenge() &&
      contactValid(this.contact(),this.paymentMethod()) &&
      (this.paymentMethod()==='cod' || (this.prepaidAvailable() && this.session.storageAvailable())),
  );
  constructor() {
    afterNextRender(async()=>{await this.account.ensure();if(this.account.profile())try{this.savedAddresses.set((await this.account.addresses()).items);}catch{}});
    const incoming=normalizeReferral(this.route.snapshot.queryParamMap.get('ref'));
    if(incoming){this.referral.capture(incoming);this.affiliate.set(incoming);this.referralText.set(incoming);}
    effect(() => {
      const lines = this.cart.lines();
      if (!this.analytics.active() || this.checkoutMeasured || this.session.uncertain() || !lines.length || lines.some(line => !line.snapshot)) return;
      this.checkoutMeasured = true;
      this.analytics.ecommerce('begin_checkout', lines.map(line => commerceItem(line.productId, line.snapshot!.name || line.slug, line.snapshot!.unitPriceMinor, line.quantity, undefined, line.slug)));
    });
    effect(() => {
      const quote = this.quote();
      if (!this.analytics.active() || this.shippingMeasured || !quote || !this.accepted() ||
          !contactValid(this.contact()) || this.session.uncertain()) return;
      this.shippingMeasured = true;
      this.analytics.ecommerce('add_shipping_info',this.quoteItems(quote));
    });
    effect(() =>
      this.seo.update(this.lang.pick('Checkout | KORA', 'إتمام الطلب | كورا'), '', false),
    );
    effect((onCleanup) => {
      this.regionReload();
      const count = this.cart.count();
      if (!count || this.session.uncertain() || this.session.coolingDown()) return;
      this.cartRecoveryAvailable.set(false);
      this.regions.set(null);
      this.regionLabels.set([]);
      this.regionError.set(null);
      const sub = this.api
        .governorates()
        .pipe(timeout(12000))
        .subscribe({
          next: (v) => {
            this.cartRecoveryAvailable.set(v.cartRecoveryAvailable === true);
            this.promotionsAvailable.set(v.promotionsAvailable===true);
            this.bundlesAvailable.set(v.bundlesAvailable===true);
            if(!this.promotionsAvailable())this.clearPromotion();
            this.prepaidAvailable.set(v.paymentMethods?.includes('prepaid') === true);
            if(!this.prepaidAvailable() && this.paymentMethod()==='prepaid') this.selectPayment('cod');
            const values =
              v.country === 'EG' && Array.isArray(v.governorates)
                ? v.governorates.filter(
                    (x) => typeof x === 'string' && x.length > 0 && x.length <= 100,
                  )
                : [];
            this.regionLabels.set(v.country==='EG'&&Array.isArray(v.regions)?v.regions:[]);
            this.regions.set([...new Set(values)]);
            if (!values.includes(this.governorate())) this.governorate.set('');
          },
          error: (e) => {
            this.prepaidAvailable.set(false);
            this.regionError.set(storeError(e));
            this.regions.set([]);
            if (storeError(e) === 'rate-limited') this.session.pauseRetries();
          },
        });
      onCleanup(() => sub.unsubscribe());
    });
    effect((onCleanup) => {
      this.refreshKey();
      const request = this.request();
      const regions = this.regions();
      if (this.session.uncertain() || this.session.coolingDown()) return;
      this.quote.set(null);
      this.quoteError.set(null);
      this.accepted.set(false);
      this.quoting.set(false);
      if (!request.items.length || !regions?.includes(request.governorate)) return;
      this.quoting.set(true);
      const sub = timer(250)
        .pipe(
          switchMap(() => this.api.quote(request).pipe(timeout(12000))),
          catchError((e) => of(storeError(e))),
        )
        .subscribe((value) => {
          this.quoting.set(false);
          if (typeof value === 'string') {
            this.quoteError.set(value);
            this.analytics.checkoutIssue('quote',value);
            if (value === 'rate-limited') this.session.pauseRetries();
          } else if (quoteValid(value, request)) this.quote.set(value);
          else {
            this.quoteError.set('unexpected');
            this.analytics.checkoutIssue('quote','unexpected');
          }
        });
      onCleanup(() => sub.unsubscribe());
    });
    if (this.session.uncertain()) void this.recover();
  }
  async recover() {
    await this.session.checkPending();
    if (this.session.snapshot()) void this.router.navigate(['/order']);
  }
  async retryOrder() {
    await this.session.retry();
    if (this.session.snapshot()) void this.router.navigate(['/order']);
  }
  update(field: keyof Contact, value: string) {
    this.contact.update((c) => ({ ...c, [field]: value }));
  }
  phoneInvalid() {
    const v = this.contact().customerPhone;
    return !!v && !/^01[0-9]{9}$/.test(normalPhone(v));
  }
  refresh() {
    if (this.session.coolingDown()) return;
    this.changed.set(false);
    this.refreshKey.update((n) => n + 1);
  }
  reloadRegions() {
    if (this.session.coolingDown()) return;
    this.regionReload.update((n) => n + 1);
  }
  money(n: number) {
    return formatEgp(n, this.lang.locale());
  }
  errorMessage(error: StoreError | null): string {
    if (error === 'conflict')
      return this.lang.pick(
        'An item, price, discount code or shipping rate changed, or an active order already exists for this phone. Review your cart and quote before trying again.',
        'تغيّر توفر منتج أو سعره أو رمز الخصم أو تكاليف الشحن، أو يوجد طلب نشط لهذا الهاتف. راجع السلة والأسعار قبل المحاولة مجدداً.',
      );
    if (error === 'rate-limited')
      return this.lang.pick(
        'Too many requests. Wait at least a minute before retrying.',
        'طلبات كثيرة. انتظر دقيقة على الأقل قبل إعادة المحاولة.',
      );
    if (error === 'unavailable')
      return this.lang.pick(
        'Checkout is currently unavailable or the session expired.',
        'إتمام الطلب غير متاح حالياً أو انتهت صلاحية الجلسة.',
      );
    if (error === 'invalid')
      return this.lang.pick(
        'Check the delivery details and complete a fresh security verification.',
        'راجع بيانات التوصيل وأعد التحقق الأمني.',
      );
    return this.lang.pick(
      'Could not complete the request. Please try again.',
      'تعذر إكمال الطلب. حاول مرة أخرى.',
    );
  }
  private quoteItems(quote: QuoteResponse) {
    return quote.lines.map(line=>commerceItem(line.productId,line.name,line.unitPriceMinor,line.quantity,undefined,line.slug));
  }
  async place() {
    this.attempted.set(true);
    if (!this.canPlace()) return;
    const displayed = this.quote()!,
      request = this.request(),
      contact = { ...this.contact() },
      token = this.challenge(), method=this.paymentMethod();
    this.submitting.set(true);
    this.changed.set(false);
    this.challenge.set('');
    try {
      // Requote immediately before creation. Any difference requires a fresh explicit review.
      const fresh = await firstValueFrom(this.api.quote(request).pipe(timeout(12000)));
      if (!quoteValid(fresh, request)) throw Error('Invalid quote');
      if (
        checkoutKey(request.items) !== checkoutKey(this.request().items) ||
        request.governorate !== this.governorate() ||
        request.locale !== this.lang.locale() || request.affiliateCode !== this.request().affiliateCode || request.promotionMode !== this.request().promotionMode || request.promotionCode !== this.request().promotionCode ||
        method!==this.paymentMethod() || (method==='prepaid' && !this.prepaidAvailable())
      ) {
        this.accepted.set(false);
        this.refresh();
        return;
      }
      this.quote.set(fresh);
      if (quoteFingerprint(fresh) !== quoteFingerprint(displayed)) {
        this.changed.set(true);
        this.analytics.checkoutIssue('quote','quote_changed');
        this.accepted.set(false);
        return;
      }
      if (this.analytics.active() && !this.paymentMeasured) {
        this.paymentMeasured = true;
        this.analytics.ecommerce('add_payment_info',this.quoteItems(fresh),{payment_type:method});
      }
      const reminder = this.reminder.token();
      await this.session.submit({...orderBody(fresh, request, contact, method), ...(reminder?{cartReminderToken:reminder}:{})}, token);
      if (this.session.snapshot()) {
        const credential=this.session.claimToken();if(credential&&this.account.profile()?.email===contact.customerEmail.trim().toLowerCase())void this.account.claim(credential).catch(()=>{});
        void this.router.navigate(['/order']);
        return;
      }
      this.accepted.set(false);
      const issue = this.session.issue();
      if (issue) this.analytics.checkoutIssue('submit',issue);
      if (!this.session.uncertain() && this.session.issue() === 'conflict') this.refresh();
    } catch (e) {
      this.quoteError.set(storeError(e));
      this.analytics.checkoutIssue('quote',storeError(e));
      if (storeError(e) === 'rate-limited') this.session.pauseRetries();
      this.quote.set(null);
      this.accepted.set(false);
    } finally {
      this.submitting.set(false);
    }
  }
}
