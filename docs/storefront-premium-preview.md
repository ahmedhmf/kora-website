# Premium storefront — P1/P2 parallel preview

## Routes and rollout
| Production (unchanged) | Parallel preview |
| --- | --- |
| `/shop` | `/shop-preview` |
| `/ar/shop` | `/ar/shop-preview` |

The arena is a lazy-loaded standalone route, isolated styles and navigation. It is not linked from the current landing page or classic store, is excluded from the sitemap, and has noindex metadata plus the existing no-store/noindex Hostinger CSR shell. It is **not access-controlled**: anyone who knows the URL can view it after owner-approved deployment. Classic shop, product detail, cart, account, checkout, order tracking, API, payment and warehouse rules are unchanged. The cart count and product details use the existing shared commerce implementation. The Classic shop link always returns to the corresponding existing EN/AR store. No automatic redirect or feature flag changes the current customer journey.

## P1/P2
- Dark pitch-inspired design tokens, existing KORA logo and Chakra Petch typeface, red accent, Arabic font and RTL, separate premium header and footer.
- Lightweight CSS perspective pitch with a spotlight, live approved product photos, prices, availability and category filters. Up to three non-lifestyle listings on the pitch; all returned listings appear in the conventional grid with pagination. Hover/focus animates the actual approved photo, and keyboard/touch controls select the spotlight without requiring hover.
- Real photos currently contain alpha transparency for the three published football listings. Non-transparent or non-square images remain intact rather than being incorrectly altered. The 360-degree CSS effect rolls the photo; it is **not** a true multi-angle 3D model. P4 will need accurate GLB/texture files or a real turntable image sequence per product; no synthetic product art is used.
- Reuses the read-only catalog endpoint and responsive image variants, localized pricing, safe media validation and existing error rules. There are no preview-specific checkout endpoints or backend changes. Reduced-motion mode disables the animation.

## Verification
Build and unit tests, plus existing fixture-only browser suite now exercises both preview routes and returns to the original shop at 320px English, 390px Arabic and 1440px English. The preview URLs are explicitly CSR and the classic sitemap remains unchanged. An approved deployment can be reviewed using the two direct URLs above; check actual transparency, product positioning, interactive focus/hover, Arabic alignment and mobile scroll. No real order is created in the automated tests.

## Later
Build P3–P9 under the preview namespace. Only after design and functionality approval, decide whether to promote the new routes to /shop and keep a classic rollback path, or use a feature switch. Do not remove the classic shop while preview work is ongoing. To roll back the preview itself, revert this PR; to simply use the old experience, no rollback or deployment is needed.
