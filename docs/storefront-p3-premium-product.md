# P3 — Premium product page (parallel preview)

Open a published product from the Arena or use its exact public slug:
- English: /shop-preview/<slug>
- Arabic: /ar/shop-preview/<slug>

The Arena pitch, collection cards and P4 modal now link to these preview details.
The header offers a classic product link and the existing cart. The classic
storefront routes, checkout, sitemap and prerendered product pages continue
unchanged. Preview product pages use the CSR shell (noindex/no-store on
Hostinger) and have no canonical, hreflang, or Product structured data.

P3 shares the existing ProductPage controller for API requests, variants,
quantity limits, EGP prices, cart mutation and commerce events. The preview
has its own template and styling. Published descriptions, whitelisted product
specifications, FAQs and merchandising data are used directly; missing fields
are omitted. The technology cards describe the actual materials without a
fabricated construction diagram. No new ERP fields or endpoints are needed.
The full-screen P4 viewer starts on the selected photograph; full rotation
still requires an approved photographic sequence for the exact ball variant.

## Review checklist

1. Open Arena and select any product; test direct URL refresh in EN and AR.
2. Select images, enlarge with P4, keyboard browse, close and verify focus.
3. Select sizes/colors; pricing and unavailable combinations should match the
   classic page. Add up to the allocated stock and confirm no more can be added.
4. On mobile, scroll past the purchase options and use the persistent purchase
   bar. Confirm the same cart count and contents on the existing cart page.
5. Check published technical details, FAQ and related items. Missing public
   content should not produce invented claims. Related product links stay
   in preview; shipping, returns and checkout are the existing routes.
6. Confirm the classic product link, RTL layout, no horizontal overflow, noindex
   and no canonical/schema on preview. No preview links are added to public
   navigation or sitemap.

Automated browser tests run against a synthetic API only, never real orders.
P5 (mini-cart) and P7 (interactive technical visualization) remain separate.
Until the preview is approved, keep the production /shop routes as they are.
