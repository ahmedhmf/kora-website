export type StoreLocale = 'en' | 'ar';
export type Category = 'football' | 'handball' | 'lifestyle';
export type Availability = 'in_stock' | 'out_of_stock';

export interface MoneyMetadata {
  currency: 'EGP';
  minorUnitExponent: 2;
  taxInclusive: true;
}
export interface RetailPrice extends MoneyMetadata {
  amountMinor: number;
}
export interface PriceRange extends MoneyMetadata {
  minAmountMinor: number;
  maxAmountMinor: number;
}
export interface CatalogImage {
  id: string;
  alt: string;
  path: string;
  width?: number;
  height?: number;
}
export interface ProductMedia extends CatalogImage {
  primary: boolean;
}
export interface BallRotation {
  id:string; path:string; width:number; height:number; columns:number; delays:number[];
}
export interface ProductVariant {
  rotation?:BallRotation;
  productId: number;
  gtin?: string | null;
  size: string | null;
  color: string | null;
  price: RetailPrice;
  availability: Availability;
  /** Optional approved photos assigned to this SKU; model gallery is the fallback. */
  media?: ProductMedia[];
  /** Advisory currently purchasable quantity, capped by the guest order limit. */
  maxOrderQuantity?: number;
}
export interface Listing {
  slug: string;
  market: 'EG';
  category: Category;
  featured: boolean;
  name: string;
  shortDescription: string;
}
export interface ProductSummary extends Listing {
  rotation?:BallRotation;
  price: PriceRange;
  availability: Availability;
  image: CatalogImage;
}
export interface PublicSpecification { key: string; label: string; value: string; }
export interface PublicFaq { key: string; question: string; answer: string; }
export interface ProductDetail extends Listing {
  rotation?:BallRotation;
  specifications?: PublicSpecification[];
  faqs?: PublicFaq[];
  locale: StoreLocale;
  description: string;
  seoTitle: string;
  seoDescription: string;
  variants: ProductVariant[];
  media: ProductMedia[];
}
export interface CatalogQuery {
  locale: StoreLocale;
  category?: Category;
  featured?: boolean;
  limit?: number;
  cursor?: string;
}
export interface CatalogPage {
  market: 'EG';
  locale: StoreLocale;
  items: ProductSummary[];
  nextCursor: string | null;
}

// Public guest checkout v1 contracts.
export interface CartLine {
  slug: string;
  productId: number;
  quantity: number;
}
export interface ShippingRegionLabel { value:string; nameEn:string; nameAr:string; }
export interface GovernoratesResponse {
  country: 'EG';
  governorates: string[];
  regions?: ShippingRegionLabel[];
  paymentMethods?: PaymentMethod[];
  promotionsAvailable?: boolean;
  bundlesAvailable?: boolean;
  cartRecoveryAvailable?: boolean;
}
export interface QuoteRequest {
  affiliateCode?: string;
  promotionMode?: true;
  promotionCode?: string;
  items: CartLine[];
  governorate: string;
  locale: StoreLocale;
}
export interface QuotedLine extends CartLine {
  name: string;
  size: string | null;
  color: string | null;
  unitPriceMinor: number;
  lineTotalMinor: number;
}
export interface QuoteResponse extends MoneyMetadata {
  affiliateCode?: string|null;
  promotion?: {key:string;code:string|null;shippingDiscountMinor:number;bundle?:{id:number;nameEn:string;nameAr:string;sets:number;discountMinor:number}}|null;
  discountMinor?: number;
  country: 'EG';
  governorate: string;
  lines: QuotedLine[];
  subtotalMinor: number;
  shippingMinor: number;
  totalMinor: number;
}
export interface SessionResponse {
  checkoutToken: string;
  expiresAt: string;
}
// Prepaid is advertised only by an explicitly enabled nonproduction backend.
export type PaymentMethod = 'cod' | 'prepaid';
export interface GuestOrderRequest extends Omit<QuoteRequest, 'items'> {
  items: (CartLine & { expectedUnitPriceMinor: number })[];
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  cartReminderToken?: string;
  shippingCity: string;
  shippingAddress: string;
  paymentMethod: PaymentMethod;
  expectedShippingMinor: number;
  expectedDiscountMinor?: number;
  expectedPromotionKey?: string|null;
}
export interface TrackingResponse extends MoneyMetadata {
  bundle?:{nameEn:string;nameAr:string;sets:number};
  discountMinor?: number;
  orderNumber: string;
  status: string;
  paymentMethod: 'cod' | 'prepaid';
  paymentStatus: string;
  paymentAttemptStatus?: 'creating' | 'checkout_ready' | 'declined' | 'captured' | 'review' | null;
  paymentStartAvailable?: boolean;
  confirmationEmailStatus?: 'queued'|'sending'|'sent'|'failed'|'review'|'cancelled'|null;
  subtotalMinor: number;
  shippingMinor: number;
  totalMinor: number;
  createdAt: string;
  reservationExpiresAt: string | null;
  trackingExpiresAt: string;
  shipmentStatus: string | null;
  refundedMinor?:number;
  returnsAvailable?:boolean;
  estimatedDelivery?: string | null;
  shipmentMilestones?: {packedAt:string|null;dispatchedAt:string|null;outForDeliveryAt:string|null;deliveredAt:string|null;returnedAt:string|null};
  courier: string | null;
  trackingNumber: string | null;
  lines: QuotedLine[];
}

export type ReturnReason='defective'|'damaged'|'wrong_item'|'size'|'changed_mind'|'other';
export interface ReturnRequest {requestKey:string;kind:'return'|'exchange';reason:ReturnReason;note:string;locale:StoreLocale;items:{productId:number;quantity:number}[]}
export interface ReturnCase {id:string;kind:'return'|'exchange';reason:ReturnReason;status:'requested'|'approved'|'rejected'|'inspected'|'completed';message:string|null;photoCount:number;createdAt:string;refundedMinor:number;items:{productId:number;quantity:number}[]}
export interface ReturnStatus {available:boolean;requestDays:number|null;items:{productId:number;name:string;size:string|null;color:string|null;quantity:number}[];cases:ReturnCase[]}
