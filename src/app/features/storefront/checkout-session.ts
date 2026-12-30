import { ReferralCode } from './referral-code';
import { AnalyticsService } from '../../core/analytics/analytics.service';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { DestroyRef, Injectable, computed, inject, PLATFORM_ID, signal } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import { CartReminderCredential } from './cart-reminder';
import { StorefrontApi, StoreError, storeError } from './storefront-api';
import { paymobCheckoutUrl } from './checkout-policy';
import { StorefrontCart } from './storefront-cart';
import { GuestOrderRequest, SessionResponse, TrackingResponse, ReturnRequest } from './storefront.models';

export const PENDING_KEY = 'kora.checkout.pending.v1';
export const TRACKING_KEY = 'kora.checkout.tracking.v1';
export const RECOVERY_KEY = 'kora.checkout.recovery.v1';
interface Credential {
  token: string;
  expiresAt: string;
  readOnly?: boolean;
}
const validCredential = (v: Credential | null): v is Credential =>
  !!v && /^[A-Za-z0-9_-]{43}$/.test(v.token) && Number.isFinite(Date.parse(v.expiresAt));
const live = (v: Credential) => Date.parse(v.expiresAt) > Date.now();
function validTracking(v: TrackingResponse): boolean {
  return (
    !!v &&
    /^KORA-\d+$/.test(v.orderNumber) &&
    v.currency === 'EGP' &&
    v.minorUnitExponent === 2 &&
    v.taxInclusive === true &&
    Array.isArray(v.lines) &&
    v.lines.length > 0 &&
    Number.isFinite(Date.parse(v.trackingExpiresAt)) &&
    ['cod', 'prepaid'].includes(v.paymentMethod)
  );
}

@Injectable({ providedIn: 'root' })
export class CheckoutSession {
  private readonly api = inject(StorefrontApi);
  private readonly analytics = inject(AnalyticsService);
  private readonly cart = inject(StorefrontCart);
  private readonly referral=inject(ReferralCode);
  private readonly reminder=inject(CartReminderCredential);
  private readonly doc = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly pending = signal<Credential | null>(null);
  private readonly tracking = signal<Credential | null>(null);
  private readonly recovery = signal<Credential | null>(null);
  private original: GuestOrderRequest | null = null;
  private definitive: StoreError | null = null;
  readonly busy = signal(false);
  readonly coolingDown = signal(false);
  private cooldownTimer: ReturnType<typeof setTimeout> | undefined;
  pauseRetries() {
    this.coolingDown.set(true);
    clearTimeout(this.cooldownTimer);
    this.cooldownTimer = setTimeout(() => this.coolingDown.set(false), 60000);
  }
  private report(error: StoreError) {
    this.issue.set(error);
    if (error === 'rate-limited') this.pauseRetries();
  }
  readonly issue = signal<StoreError | null>(null);
  readonly snapshot = signal<TrackingResponse | null>(null);
  readonly storageAvailable = signal(true);
  readonly uncertain = computed(() => !!this.pending());
  readonly hasTracking = computed(() => !!this.tracking() || !!this.recovery());
  readonly canRetry = signal(false);
  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.cooldownTimer));
    this.pending.set(this.read(PENDING_KEY));
    const recovery=this.read(RECOVERY_KEY);
    if(recovery)this.recovery.set({...recovery,readOnly:true});
    const t = this.read(TRACKING_KEY);
    if (t && live(t)) this.tracking.set(t);
    else this.write(TRACKING_KEY, null);
  }
  private read(key: string): Credential | null {
    if (!this.browser) return null;
    try {
      const raw = this.doc.defaultView?.sessionStorage.getItem(key);
      const value = raw ? (JSON.parse(raw) as Credential) : null;
      return validCredential(value) ? { token: value.token, expiresAt: value.expiresAt, ...(value.readOnly===true?{readOnly:true}:{}) } : null;
    } catch {
      this.storageAvailable.set(false);
      return null;
    }
  }
  private write(key: string, value: Credential | null) {
    if (!this.browser) return;
    try {
      if (value) this.doc.defaultView!.sessionStorage.setItem(key, JSON.stringify(value));
      else this.doc.defaultView!.sessionStorage.removeItem(key);
    } catch {
      this.storageAvailable.set(false);
    }
  }
  private remember(value: Credential | null) {
    this.pending.set(value);
    this.write(PENDING_KEY, value);
    if (!value) {
      this.original = null;
      this.definitive = null;
      this.canRetry.set(false);
    }
  }
  private finish(value: TrackingResponse, token: string, consume: boolean) {
    if (!validTracking(value)) throw new Error('Invalid tracking response');
    const credential = { token, expiresAt: value.trackingExpiresAt };
    this.tracking.set(credential);
    this.write(TRACKING_KEY, credential);
    // Only the pending submission may consume the cart; manual tracking never does.
    if (consume) {this.cart.consume(value.lines);this.referral.set(null);this.reminder.clear();}
    this.remember(null);
    this.snapshot.set(value);
    this.issue.set(null);
    if (consume) this.analytics.purchase(value);
  }
  async submit(body: GuestOrderRequest, challenge: string): Promise<void> {
    if (this.busy() || this.coolingDown() || this.pending()) return;
    this.busy.set(true);
    this.issue.set(null);
    this.snapshot.set(null);
    try {
      const session: SessionResponse = await firstValueFrom(
        this.api.session(challenge).pipe(timeout(15000)),
      );
      const credential = { token: session.checkoutToken, expiresAt: session.expiresAt };
      if (!validCredential(credential) || !live(credential)) throw new Error('Invalid session');
      this.original = structuredClone(body);
      this.definitive = null;
      this.remember(credential);
      await this.post();
    } catch (e) {
      this.report(storeError(e));
    } finally {
      this.busy.set(false);
    }
  }
  private async post() {
    const current = this.pending(),
      body = this.original;
    if (!current || !body) return;
    this.canRetry.set(false);
    try {
      const value = await firstValueFrom(
        this.api.createOrder(current.token, body).pipe(timeout(20000)),
      );
      this.finish(value, current.token, true);
    } catch (e) {
      const error = storeError(e);
      // A definitive server rejection can be released only after checking this exact session.
      this.definitive = ['invalid', 'conflict', 'unavailable'].includes(error) ? error : null;
      this.report(error);
      await this.lookupPending();
    }
  }
  private async lookupPending(): Promise<void> {
    const current = this.pending();
    if (!current) return;
    this.canRetry.set(false);
    try {
      const value = await firstValueFrom(this.api.track(current.token).pipe(timeout(15000)));
      this.finish(value, current.token, true);
    } catch (e) {
      const error = storeError(e);
      if (error === 'unavailable' && (this.definitive || !live(current))) {
        const reason = this.definitive ?? 'unavailable';
        this.remember(null);
        this.issue.set(reason);
      } else {
        // A 404 alone while the session is live is ambiguous (order may still be committing).
        this.canRetry.set(error === 'unavailable' && !!this.original && live(current));
        if (!this.issue() || error === 'rate-limited') this.report(error);
      }
    }
  }
  async checkPending() {
    if (this.busy() || this.coolingDown() || !this.pending()) return;
    this.busy.set(true);
    this.issue.set(null);
    try {
      await this.lookupPending();
    } finally {
      this.busy.set(false);
    }
  }
  async retry() {
    if (this.busy() || this.coolingDown() || !this.pending() || !this.original) return;
    this.busy.set(true);
    this.issue.set(null);
    try {
      await this.lookupPending();
      if (this.canRetry()) await this.post();
    } finally {
      this.busy.set(false);
    }
  }
  async startPayment() {
    const current=this.tracking(), order=this.snapshot();
    if(!this.browser || !this.storageAvailable() || !current || current.readOnly || !live(current) || this.busy() ||
      this.coolingDown() || this.pending() || !order?.paymentStartAvailable ||
      order.paymentMethod!=='prepaid' || order.paymentStatus!=='pending' || order.status!=='awaiting_payment') return;
    this.busy.set(true); this.issue.set(null);
    // A lost response may have created the intention. Require a fresh status lookup before another click.
    this.snapshot.set({...order,paymentStartAvailable:false});
    try {
      const result=await firstValueFrom(this.api.startPayment(current.token).pipe(timeout(20000)));
      const url=paymobCheckoutUrl(result.checkoutUrl);
      if(!url) throw Error('Invalid payment URL');
      // Never put tracking credentials or payment URLs in persistence, logs, analytics or our URLs.
      this.doc.defaultView!.location.assign(url);
    } catch(e) {this.report(storeError(e));}
    finally {this.busy.set(false);}
  }
  claimToken():string|null {try{return this.returnToken();}catch{return null;}}
  private returnToken(){const current=this.recovery()??this.tracking();if(!current||!live(current)||this.pending())throw Error('Order unavailable');return current.token;}
  returnStatus(){return firstValueFrom(this.api.returns(this.returnToken()).pipe(timeout(15000)));}
  requestReturn(body:ReturnRequest){return firstValueFrom(this.api.requestReturn(this.returnToken(),body).pipe(timeout(15000)));}
  returnPhoto(id:string,file:File){return firstValueFrom(this.api.returnPhoto(this.returnToken(),id,file).pipe(timeout(20000)));}
  async refreshTracking() {
    if (this.busy() || this.coolingDown()) return;
    if (this.pending()) {
      await this.checkPending();
      return;
    }
    const recovered=this.recovery();
    const current = recovered??this.tracking();
    if (!current) return;
    this.busy.set(true);
    this.issue.set(null);
    try {
      if (!live(current)) {
        if(recovered){this.recovery.set(null);this.write(RECOVERY_KEY,null);}
        else{this.tracking.set(null);this.write(TRACKING_KEY,null);}
        this.snapshot.set(null);
        this.issue.set('unavailable');
        return;
      }
      const value = await firstValueFrom(this.api.track(current.token).pipe(timeout(15000)));
      if (!validTracking(value)) throw new Error('Invalid tracking response');
      if(recovered){
        const credential={token:current.token,expiresAt:value.trackingExpiresAt,readOnly:true};
        this.tracking.set(credential);this.write(TRACKING_KEY,credential);
        this.recovery.set(null);this.write(RECOVERY_KEY,null);
      }
      this.snapshot.set(current.readOnly?{...value,paymentStartAvailable:false}:value);
      if(!current.readOnly&&value.paymentMethod==='prepaid' && value.paymentStatus==='paid') this.analytics.purchase(value);
    } catch (e) {
      if(recovered){
        this.snapshot.set(null);
        if(storeError(e)==='unavailable'){this.recovery.set(null);this.write(RECOVERY_KEY,null);}
      }
      this.report(storeError(e));
    } finally {
      this.busy.set(false);
    }
  }
  forget() {
    if (this.pending() || this.busy()) return;
    this.tracking.set(null);this.recovery.set(null);
    this.snapshot.set(null);
    this.write(TRACKING_KEY, null);this.write(RECOVERY_KEY,null);
  }
}
