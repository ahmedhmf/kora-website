# Storefront foundation (S1)

## Architecture review

- Website baseline: main at `e4c8327a12f73a456cff8af3f1e7b1355c7c8dda`. Angular 22 standalone, SSR with static prerendering; Hostinger packages the browser directory. The landing page uses its own scroll-snap container and fixed logo, not a conventional navigation shell. Existing landing, information, legal, newsletter and contact code/assets are unchanged. Shop navigation on the landing page is deferred per Ahmed.
- KORA World baseline: main at `54d7196`, newer than the handover's PR #40 baseline. Reviewed `api/src/storefront/storefront.controller.ts`, `storefront.service.ts`, `storefront-cors.ts`, `guest-checkout.controller.ts`, `guest-checkout-policy.ts`, `commerce-listings/listing-policy.ts`, and `nginx/default.conf`. Current media IDs are UUID strings (not the numeric examples in the handover); /api is stripped by the proxy.
- Storefront lazy routes: /shop, /shop/:slug, /cart, /checkout, /order. All are client-rendered so the current Hostinger static hosting works and mutable prices/stock are never prerendered. The upload workflow uses index.csr.html for direct shop visits; the original seven prerendered pages are preserved. No new build or deployment workflow is triggered by this feature branch.
- EN/AR preference affects the storefront only, uses the document language/direction while inside the shop, and is restored on leaving. The preference is the only browser storage used in S1. EGP is formatted using Intl from integer minor units with an exponent of two.
- The API client uses public catalog GET routes only, omits credentials, requests no-store and opts out of transfer cache. No staff APIs, checkout writes, payments, stock mutations or fallback catalog. Typed checkout contracts are included for future work, no checkout methods yet.
- Production uses `https://world.korafc.com/api` centrally; development uses `http://localhost:3000` via Angular file replacement. Change the development base for an approved staging environment, never embed secrets. The local mock is an independent Node process outside the Angular bundle.
- S1 read-only catalog smoke UI exercises actual API shapes, price range, availability, error state and opaque cursor pagination. The detailed product experience, filtering, variant selection, SEO and visual polish are S2. Cart, checkout and tracking deliberately show unavailable states. No active purchasing functionality.

## Local development

1. Install: `npm ci`.
2. Run `npm run storefront:mock` in terminal one (port 3000, stop any conflicting local backend first). All listings are clearly labeled test data; the mock intentionally includes an empty intermediate page with a next cursor. It is read-only and binds to localhost.
3. Run `npm start` in terminal two, navigate to http://localhost:4200/shop.
4. Switch languages, load more twice, open a listing and try an unknown slug. Use /cart, /checkout and /order to see the disabled states. If testing the real local API, stop the mock and start only the approved nonproduction backend.
5. Run `npm test -- --watch=false` and `npm run build`.

The production build never references the local mock script. Do not copy fixture data into real listings or enable backend flags for UI development.

## Before release

Actual production routing, flags, CORS/CSP, catalog configuration and server security headers are not verified. Validate with approved staging data and both languages. Verify direct URLs using the Hostinger upload package and the actual site's Apache configuration; ensure the storefront API is permitted by the active CSP (connect-src and img-src) without weakening unrelated directives. Full browser visual/accessibility testing and S2 detail SEO strategy remain pending. Do not publish, merge, or enable public checkout or live payments without approval.
