# P8/P9 — Premium purchase flow and staged migration

## Release scope

- Arena and premium PDP now link to /cart-preview and /checkout-preview.
- These use **the exact same** CartPage and CheckoutPage controllers, quote,
  stock limits, promotions/referral, saved addresses, COD and test-payment
  rules, Turnstile, order session/idempotency and cart storage as /cart and
  /checkout. No separate checkout API, storage key, or order creation path.
- Transaction routes use the Arena palette, responsive cards, purchase
  progress, prominent summary, localized labels and RTL. Like the classic
  private routes, these two URLs use the remembered storefront language;
  switching language in checkout keeps contact fields in memory and requests
  a fresh quote. Nothing new is stored about customers.
- Successful checkout proceeds to the existing shared /order tracking page.
  Account, support, recovery links and legal pages remain shared.
- Both classic product/catalog routes, variant URLs, SEO schema, sitemap,
  Merchant feeds and prerendered pages remain canonical and unchanged except
  the optional Arena entry on classic /shop and /ar/shop.
- P9 is an **opt-in pilot**, not a canonical cutover. The entry is a localized
  link, not an automatic redirect or persistent preference. Customers can use
  the classic store, change back from Arena or use Classic cart immediately.
  No design toggle is sent to the backend or stored in personal data.

## Rollout and rollback

1. Review the P7 and P8/P9 PRs; merge only with owner approval, in that order
   if they are separate. The combined branch contains the P7 changes if
   still unmerged.
2. Use the existing **main** Hostinger publication pipeline; never deploy the
   synthetic PR ZIP. Check main live-snapshot build and packaging.
3. Review /shop-preview and /ar/shop-preview, then cart-preview and
   checkout-preview using approved products. Confirm the classic /shop and
   /ar/shop URLs and variant URLs still work.
4. Run read-only post-deployment checks:
   `node tools/production-smoke.mjs --premium`. This checks the no-store,
   noindex, no-referrer headers for the preview and transaction routes; it
   never places an order. Existing scheduled monitoring stays unchanged.
5. Owner can perform one intentional test order with stocked product and
   controlled customer details, then verify ERP allocation, email and
   order tracking. Automated tests use synthetic API only, and no real
   order is created by CI. Test actual Turnstile on a narrow phone.
6. If needed, set `PREMIUM_PILOT_ENABLED = false` in
   `src/app/features/storefront/premium-pilot.ts` and publish through the
   same approved pipeline. That removes public pilot entry (direct URLs
   remain reachable). Revert the combined PR to remove the new routes.
   Existing cart lines and order credentials carry over without migration;
   unsent checkout contact fields are intentionally not saved on navigation.

## Acceptance checks

- EN 320/1440, AR 390 browser checks: classic and premium purchase flows,
  pilot link, cart stock revalidation, shared cart, unchanged classic
  checkout, quote/acceptance/verification and synthetic COD completion.
- Production package retains canonical HTML and SEO for catalog, products
  and Merchant variant routes; new transaction URLs are CSR and noindex.
- Full canonical migration is a later explicit approval: first close
  feature-parity gaps (classic comparison and featured filter, cart
  merchandising discovery, Arena commerce analytics and other public SEO
  parity), inspect real device performance and real media, then design
  SSR/prerender-safe canonical promotion. Never redirect canonical URLs
  to noindex preview pages. No actual 360 assets are assumed.
