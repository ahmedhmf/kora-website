import {ReturnRequestPanel} from './return-request-panel';
import {deliveryEstimate} from './delivery-estimate';
import { Component, effect, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CheckoutSession } from './checkout-session';
import { StorefrontLanguage } from './storefront-language';
import { StorefrontSeo } from './storefront-seo';
import { orderTimeline } from './order-timeline';
import { formatEgp } from './storefront-format';

@Component({
  selector: 'app-order-page',
  imports: [RouterLink,ReturnRequestPanel],
  styleUrls: ['./checkout-page.scss','./order-page.scss'],
  template: ` <section class="checkout">
    <header class="heading">
      <h1>{{ lang.pick('Order tracking', 'تتبع الطلب') }}</h1>
    </header>
    @if (session.uncertain()) {
      <div class="panel">
        <h2>{{ lang.pick('Order status not yet verified', 'لم يتم التحقق من حالة الطلب بعد') }}</h2>
        <p>
          {{
            lang.pick(
              'Do not create a new order. Return to checkout to recover the existing submission.',
              'لا تبدأ طلباً جديداً. عد إلى إتمام الطلب للتحقق من الطلب السابق.'
            )
          }}
        </p>
        <a class="primary" routerLink="/checkout">{{
          lang.pick('Recover order', 'استعادة الطلب')
        }}</a>
      </div>
    } @else if (session.snapshot(); as order) {
      <div class="layout">
        <div class="details">
          <div class="panel">
            <p>{{ lang.pick('Order number', 'رقم الطلب') }}</p>
            <h2 dir="ltr">{{ order.orderNumber }}</h2>
            <h2>{{ status(order.shipmentStatus && order.shipmentStatus !== 'cancelled' ? order.shipmentStatus : order.status) }}</h2>
            @if (
              order.status === 'confirmed' &&
              order.paymentMethod === 'cod' &&
              order.paymentStatus === 'pending'
            ) {
              <p>
                {{
                  lang.pick(
                    'Your order is confirmed. Payment is due on delivery; no online payment has been taken.',
                    'تم تأكيد طلبك. الدفع عند الاستلام، ولم يتم خصم أي مبلغ عبر الإنترنت.'
                  )
                }}
              </p>
            }
            @if(order.paymentMethod==='prepaid'){
              @if(order.paymentStatus==='paid'){
                <p role="status">{{lang.pick('Payment verified by KORA World. Your order is confirmed.','تم التحقق من الدفع وتم تأكيد طلبك.')}}</p>
              } @else if(order.paymentStatus==='refunded'){
                <p role="status">{{lang.pick('Refund recorded by KORA World.','تم تسجيل رد المبلغ.')}}</p>
              } @else if(order.paymentAttemptStatus==='review'){
                <p class="notice" role="alert">{{lang.pick('Payment requires review. Do not pay again. Contact KORA with your order number.','الدفع يحتاج إلى مراجعة. لا تدفع مرة أخرى. تواصل مع كورا برقم الطلب.')}}</p>
              } @else if(order.status==='expired'||order.status==='cancelled'){
                <p class="notice">{{lang.pick('This order is no longer payable. If you have paid, contact KORA before placing a new order.','لا يمكن دفع هذا الطلب. إذا دفعت، تواصل مع كورا قبل طلب جديد.')}}</p>
              } @else if(order.paymentAttemptStatus==='declined'){
                <p class="notice">{{lang.pick('Payment was declined. Refresh status or contact KORA before trying again.','تم رفض الدفع. حدّث الحالة أو تواصل مع كورا قبل المحاولة مجدداً.')}}</p>
              } @else if(order.paymentStartAvailable){
                <p>{{lang.pick('Your order is reserved temporarily. Continue to the hosted test checkout.','تم حجز طلبك مؤقتاً. تابع الدفع التجريبي.')}}</p>
                <button class="primary" [disabled]="session.busy() || session.coolingDown() || !session.storageAvailable()" (click)="session.startPayment()">{{lang.pick('Continue to Paymob test checkout','المتابعة إلى الدفع التجريبي')}}</button>
              } @else {
                <p role="status">{{lang.pick('Waiting for verified payment. Refresh the status. Do not pay again if you are unsure.','بانتظار التحقق من الدفع. حدّث الحالة ولا تدفع مرة أخرى إذا لم تكن متأكداً.')}}</p>
              }
            }
            @if(timeline(order); as steps){
              <section class="tracking-progress" aria-labelledby="tracking-progress-title">
                <h3 id="tracking-progress-title">{{lang.pick('Delivery progress','مراحل التوصيل')}}</h3>
                <ol class="timeline">
                  @for(step of steps;track step.key){
                    <li [class.done]="step.state==='complete'" [class.current]="step.state==='current'" [class.exception]="step.state==='exception'" [attr.aria-current]="step.state==='current'||step.state==='exception'?'step':null">
                      <span class="timeline-marker" aria-hidden="true">{{step.state==='complete'?'✓':step.state==='exception'?'!':'●'}}</span>
                      <div><strong>{{status(step.key)}}</strong>
                        @if(step.date){<time [attr.datetime]="step.date">{{date(step.date)}}</time>}
                        @if(step.state==='current'){<small>{{lang.pick('Current status','الحالة الحالية')}}</small>}
                        @if(step.state==='pending'){<small>{{lang.pick('Pending','قيد الانتظار')}}</small>}
                      </div>
                    </li>
                  }
                </ol>
              </section>
            }
            <dl>
              <div>
                <dt>{{ lang.pick('Payment method', 'طريقة الدفع') }}</dt>
                <dd>
                  {{
                    order.paymentMethod === 'cod'
                      ? lang.pick('Cash on delivery', 'الدفع عند الاستلام')
                      : lang.pick('Prepaid', 'دفع مسبق')
                  }}
                </dd>
              </div>
              <div>
                <dt>{{ lang.pick('Payment status', 'حالة الدفع') }}</dt>
                <dd>{{ status(order.paymentStatus) }}</dd>
              </div>
              <div>
                <dt>{{ lang.pick('Shipment', 'الشحنة') }}</dt>
                <dd>
                  {{
                    order.shipmentStatus
                      ? status(order.shipmentStatus)
                      : lang.pick('Not yet shipped', 'لم تُشحن بعد')
                  }}
                </dd>
              </div>
              @if (deliveryEstimate(order.estimatedDelivery); as eta) {
                <div>
                  <dt>{{ lang.pick('Estimated delivery', 'موعد التوصيل المتوقع') }}</dt>
                  <dd>{{ eta }}</dd>
                  <small>{{ lang.pick('Estimate, not a guarantee', 'موعد تقديري غير مضمون') }}</small>
                </div>
              }
              @if (order.courier) {
                <div>
                  <dt>{{ lang.pick('Courier', 'شركة الشحن') }}</dt>
                  <dd>{{ order.courier }}</dd>
                </div>
              }
              @if (order.trackingNumber) {
                <div>
                  <dt>{{ lang.pick('Tracking number', 'رقم التتبع') }}</dt>
                  <dd dir="ltr">{{ order.trackingNumber }}</dd>
                </div>
              }
            </dl>
            <button
              class="secondary"
              [disabled]="session.busy() || session.coolingDown()"
              (click)="session.refreshTracking()"
            >
              {{ lang.pick('Refresh order status', 'تحديث حالة الطلب') }}
            </button>
            @if (session.issue()) {
              <p role="alert" class="notice">
                {{
                  lang.pick(
                    'Could not refresh. The displayed status may be outdated.',
                    'تعذر التحديث. قد تكون الحالة المعروضة غير محدثة.'
                  )
                }}
              </p>
            }
          </div>
          <div class="panel">
            <h2>{{ lang.pick('Keep your order access', 'احتفظ بإمكانية متابعة طلبك') }}</h2>
            <p>
              {{
                lang.pick(
                  'Tracking is available in this browser tab until',
                  'التتبع متاح في صفحة المتصفح هذه حتى'
                )
              }}
              {{ date(order.trackingExpiresAt) }}.
              {{
                lang.pick(
                  'Closing this tab removes local access. If you received a confirmation email, use its private tracking link to return. Your order number alone cannot restore access.',
                  'إغلاق هذه الصفحة يفقدك الوصول المحلي. إذا تلقيت رسالة التأكيد، استخدم رابط التتبع الخاص فيها للعودة. رقم الطلب وحده لا يستعيد الوصول.'
                )
              }}
            </p>
            @if (order.confirmationEmailStatus === 'sent') {
              <p role="status">{{lang.pick('Confirmation email submitted for delivery. Check your inbox or spam folder for the private tracking link.','تم إرسال رسالة التأكيد للتوصيل. راجع بريدك أو الرسائل غير المرغوب فيها لرابط التتبع الخاص.')}}</p>
            } @else if (order.confirmationEmailStatus === 'queued' || order.confirmationEmailStatus === 'sending') {
              <p role="status">{{lang.pick('Your confirmation email is being prepared.','جارٍ تجهيز رسالة تأكيد طلبك.')}}</p>
            } @else if (order.confirmationEmailStatus === 'failed' || order.confirmationEmailStatus === 'review') {
              <p class="notice">{{lang.pick('Email delivery is not confirmed. Keep the order number and contact KORA if needed.','لم يتم تأكيد إرسال البريد. احتفظ برقم الطلب وتواصل مع كورا عند الحاجة.')}}</p>
            }
            @if (!session.storageAvailable()) {
              <p class="notice">
                {{
                  lang.pick(
                    'Browser storage is unavailable. Access will be lost on reload.',
                    'تخزين المتصفح غير متاح. ستفقد إمكانية التتبع عند إعادة التحميل.'
                  )
                }}
              </p>
            }
            <button class="secondary" [disabled]="session.busy()" (click)="forget()">
              {{
                confirmForget
                  ? lang.pick('Confirm remove access', 'تأكيد حذف الوصول')
                  : lang.pick('Remove tracking access', 'حذف إمكانية التتبع')
              }}
            </button>
          </div>
          <p><a routerLink="/support">{{lang.pick('Need help with this order?','هل تحتاج إلى مساعدة بشأن هذا الطلب؟')}}</a></p>
          @if(order.returnsAvailable){<app-return-request-panel [order]="order" />}
        </div>
        <aside class="panel summary">
          <h2>{{ lang.pick('Order summary', 'ملخص الطلب') }}</h2>
          @for (line of order.lines; track line.productId) {
            <div class="line">
              <div>
                <strong>{{ line.name }}</strong
                ><small>{{ line.size }} {{ line.color }} · × {{ line.quantity }}</small>
              </div>
              <b>{{ money(line.lineTotalMinor) }}</b>
            </div>
          }
          <dl>
            <div>
              <dt>{{ lang.pick('Subtotal', 'الإجمالي الفرعي') }}</dt>
              <dd>{{ money(order.subtotalMinor) }}</dd>
            </div>
            @if(order.refundedMinor){<div><dt>{{lang.pick('Recorded refunds','المبالغ المستردة المسجلة')}}</dt><dd>{{money(order.refundedMinor)}}</dd></div>}
            @if(order.bundle;as b){<div><dt>{{lang.pick(b.nameEn,b.nameAr)}}</dt><dd>× {{b.sets}}</dd></div>}
            @if(order.discountMinor){<div><dt>{{ lang.pick('Discount','الخصم') }}</dt><dd>−{{ money(order.discountMinor) }}</dd></div>}
            <div>
              <dt>{{ lang.pick('Delivery', 'الشحن') }}</dt>
              <dd>{{ money(order.shippingMinor) }}</dd>
            </div>
            <div class="total">
              <dt>{{ lang.pick('Order total', 'إجمالي الطلب') }}</dt>
              <dd>{{ money(order.totalMinor) }}</dd>
            </div>
          </dl>
          <small>{{ lang.pick('Tax included', 'شامل الضريبة') }}</small
          ><a class="primary" [routerLink]="lang.shopPath()">{{
            lang.pick('Continue shopping', 'متابعة التسوق')
          }}</a>
        </aside>
      </div>
    } @else {
      <div class="panel">
        @if (session.busy()) {
          <p role="status">
            {{ lang.pick('Checking order status…', 'جارٍ التحقق من حالة الطلب…') }}
          </p>
        } @else {
          <h2>{{ lang.pick('No order available to track', 'لا يوجد طلب متاح للتتبع') }}</h2>
          <p>
            {{
              lang.pick(
                'Open the private tracking link in your confirmation email. Access may have expired or be temporarily unavailable. The order number alone cannot retrieve an order.',
                'افتح رابط التتبع الخاص في رسالة التأكيد. قد يكون الوصول منتهي الصلاحية أو غير متاح مؤقتاً. رقم الطلب وحده لا يكفي لاسترجاع الطلب.'
              )
            }}
          </p>
          @if (session.hasTracking()) {
            <button
              class="secondary"
              [disabled]="session.coolingDown()"
              (click)="session.refreshTracking()"
            >
              {{ lang.pick('Try again', 'حاول مرة أخرى') }}
            </button>
          }
          <a [routerLink]="lang.shopPath()">{{ lang.pick('Back to shop', 'العودة إلى المتجر') }}</a>
        }
      </div>
    }
  </section>`,
})
export class OrderPage {
  deliveryEstimate(value?:string|null):string|null {return deliveryEstimate(value,this.lang.locale());}

  readonly session = inject(CheckoutSession);
  readonly lang = inject(StorefrontLanguage);
  private readonly seo = inject(StorefrontSeo);
  readonly timeline = orderTimeline;
  confirmForget = false;
  constructor() {
    effect(() =>
      this.seo.update(this.lang.pick('Order tracking | KORA', 'تتبع الطلب | كورا'), '', false),
    );
    void this.session.refreshTracking();
  }
  forget() {
    if (this.confirmForget) this.session.forget();
    else this.confirmForget = true;
  }
  money(n: number) {
    return formatEgp(n, this.lang.locale());
  }
  date(s: string) {
    return new Intl.DateTimeFormat(this.lang.locale() === 'ar' ? 'ar-EG' : 'en-EG', {
      dateStyle: 'long',
    }).format(new Date(s));
  }
  status(s: string): string {
    const labels: Record<string, [string, string]> = {
      confirmed: ['Confirmed', 'تم التأكيد'],
      awaiting_payment: ['Awaiting payment', 'بانتظار الدفع'],
      fulfilled: ['Fulfilled', 'تم التنفيذ'],
      cancelled: ['Cancelled', 'ملغى'],
      expired: ['Expired', 'منتهي الصلاحية'],
      pending: ['Not paid', 'لم يتم الدفع'],
      paid: ['Paid', 'تم الدفع'],
      refunded: ['Refunded', 'تم رد المبلغ'],
      packed: ['Packed', 'تم التجهيز'],
      dispatched: ['Shipped', 'تم الشحن'],
      out_for_delivery: ['Out for delivery', 'الطلب في طريقه إليك'],
      delivered: ['Delivered', 'تم التسليم'],
      failed: ['Delivery failed', 'تعذر التسليم'],
      returned: ['Returned', 'تم الإرجاع'],
    };
    const v = labels[s];
    return v ? this.lang.pick(...v) : this.lang.pick('Status unavailable', 'الحالة غير متاحة');
  }
}
