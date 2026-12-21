# KORA Website

An Angular single-page site for KORA match balls and handballs. The eight full-screen sections share the same scroll-snap navigation and reveal animations.

## Sections

Each section lives in `src/app/features/landing/sections/`:

1. `hero-section` — Match Balls hero
2. `dna-section` — Performance With Purpose
3. `identity-section` — Culture, Performance, Expression
4. `footballs-section` — Football product features
5. `handball-section` — More Than a Game
6. `handball-technology-section` — Handball construction
7. `handball-balls-section` — Handball product features
8. `footer-section` — Newsletter panel

The ordered sections and scroll behavior are maintained in:

- `src/app/features/landing/landing-page/` — section composition, progress, scroll-snap and keyboard navigation
- `src/app/core/store/scroll.store.ts` — section metadata and active/visited state
- `src/app/shared/components/scroll-nav-dots/` — right-side navigation dots
- `src/app/layout/navbar/` — KORA logo that returns to the first section

KORA artwork and SVG marks are stored in `public/assets/kora/`. Site-wide styles and the Chakra Petch font are configured in `src/styles.scss`.

## Development

```bash
npm ci
npm start
```

Build the production bundle with `npm run build`; run unit tests with `npm test`.

## SEO sitemap (Step 1)

The source sitemap is generated from the released brand/legal allowlist in
`tools/sitemap.mjs`. The Hostinger release appends the prerendered English and Arabic shop and published product URLs from the validated catalog snapshot. Cart, checkout and order tracking remain excluded.

- `npm run seo:sitemap` regenerates `public/sitemap.xml` after allowlist changes.
- `npm run seo:check` checks the committed sitemap and robots directive.
- `npm run seo:test` runs the dependency-free sitemap tests.
- `npm run build` regenerates the sitemap before Angular builds the site.
- The Hostinger ZIP workflow checks that the packaged sitemap, robots.txt and
  each listed prerendered HTML page are present before packaging.

After deploying the reviewed build to Hostinger, verify that
`https://korafc.com/sitemap.xml` serves XML (HTTP 200, not the landing page),
and that `https://korafc.com/robots.txt` references it. Submit the sitemap URL
in Google Search Console.

## SEO canonical URLs and routing (Step 2)

Published Angular routes declare `canonicalPath` in `app.routes.ts`. The root
canonical service writes exactly one preferred HTTPS URL on navigation and
removes it on non-public pages. The Hostinger configuration in
`deploy/hostinger.htaccess` consolidates HTTP and alternate hosts with 308
redirects, redirects duplicate content paths to slashless URLs, serves known
storefront routes from the CSR shell, and returns a real 404 for missing paths
and assets. `public/404.html` is a static error document; the Angular wildcard
component handles client navigation and the Node server route returns 404.

After deploying the reviewed build (including `.htaccess`), verify in production:

- HTTP and www requests permanently redirect to `https://korafc.com` preserving path/query.
- `/about`, `/footballs`, `/handballs` and `/technology` (including trailing slash and index.html variants) return HTTP 301 to the corresponding existing homepage sections: `/#identity`, `/#footballs`, `/#handball-balls`, and `/#dna`. Legacy content redirects discard old query strings so they cannot interfere with the section fragment.
- Verify redirected visitors reach the correct section after the landing app initializes; verify the existing logo, scroll dots and cinematic scrolling still work.
- Legal pages retain their slashless canonical URLs.
- `/sitemap.xml` is XML; `/robots.txt` is text; direct PHP endpoints remain accessible.
- `/shop`, `/shop/<slug>`, `/cart`, `/checkout` and `/order` still load the CSR shell.
- `/nonexistent-page` and `/assets/nonexistent.webp` return HTTP 404, not the homepage.
- Each published page has exactly one canonical matching its sitemap URL.

Hostinger's live TLS/rewrite behavior must be checked after deployment. If TLS
is terminated by an upstream proxy, confirm that the hosting server exposes
HTTPS correctly before enabling the redirect to avoid a loop. A valid-looking
but unknown product slug still has an application-level error on static hosting;
true product-level HTTP 404 and localized canonical URLs are deferred to the
storefront SSR and localization steps.

## Single-page brand experience

The landing page is the only brand-content page, shared across English and Arabic URLs. Aside from the language switch, no new navigation, menus,
sections, or layout changes are introduced. Old informational URLs are
redirected to existing section anchors rather than prerendered as separate pages.
The static rewrite rules precede file/directory checks so even leftover old
HTML directories from a previous Hostinger upload are redirected. The sitemap
excludes those redirects and never lists URL fragments. Storefront and legal
routes remain separate. The old information component source is retained but
is no longer routed or prerendered.

## Newsletter

The footer validates the email field and privacy checkbox, but **does not submit or store addresses** yet. Connect a subscription provider before enabling real signups.


### Landing performance assets

The desktop hero and two product sections select width-based WebP variants under
`public/assets/kora/optimized-v1/`. The portrait mobile artwork is unchanged.
The original full-resolution product images are retained for 2560px candidates,
and `Home.webp` remains the social sharing image. Smaller variants were generated
from the repository artwork using ImageMagick (1280/1920px, WebP quality 86 for
hero and 92 for product images; 2560px hero at quality 92). No cropping or artwork
changes were made.

Chakra Petch is self-hosted as full WOFF2 fonts (all previously requested weights
and styles), compressed losslessly from the upstream [Google Fonts sources](https://github.com/google/fonts/tree/main/ofl/chakrapetch).
The SIL Open Font License is included with the fonts. No Google Fonts connection
is required at runtime. Bump the asset directory version when replacing these
immutable cached files. HTML is revalidated; PHP endpoints are not cached by
the static caching rules.

Footer verification starts near the footer or on focus, with an eager fallback
for browsers without IntersectionObserver. Submission still requires a valid
Turnstile token. After deployment verify the actual cache/compression response
headers, both forms, and desktop/mobile Core Web Vitals in PageSpeed Insights.

### Landing localization

The English root (/) and Arabic (/ar) use the same LandingPageComponent and static Transloco dictionaries under src/app/core/i18n. The route resolver loads the language before SSR/prerendering; no cookie, IP-based redirect or translation API is needed. The generated landing pages have independent canonical URLs and reciprocal en/ar/x-default hreflang links. The existing storefront and legal pages retain their previous language behavior; Arabic legal links explicitly identify English content. Technical brand material names and artwork remain unchanged. Noto Sans Arabic is locally hosted under the SIL OFL license, with its normal-width Arabic glyph subset. Bump font asset versions when replacing them.

## Hostinger Git deployment

The `main` branch is Angular source, **not** a deployable HTML/PHP website.
The Build Hostinger Upload ZIP workflow tests and builds it, validates the
prerendered SEO package, and retains the ZIP as a fallback artifact. A second
job runs only on successful main builds and publishes the *same* validated
package to the generated `production` branch using `tools/publish-hostinger.sh`.
Production is a generated snapshot, not an editable development branch.
Never merge production back into main or manually edit its files.

One-time Hostinger setup:

1. Back up the current site and verify that `brevo-keys.php` and
   `turnstile-keys.php` are outside the site's `public_html` folder, as required
   by the PHP endpoints. Never commit actual credentials.
2. In Git deployment, select repository `ahmedhmf/kora-website`, branch
   `production`, source directory `./`, deployment directory `public_html`.
   Remove or disable the old main-branch deployment association if necessary;
   do not delete the website or its secret configuration.
3. Deploy manually once, confirm the root serves the compiled site and run the
   production checks above. Test both forms and the storefront.
4. Enable Hostinger automatic deployment if desired. Verify the next GitHub
   publish really triggers it; if not, use Hostinger's manual Deploy action.
   The GitHub workflow publishes a branch, it does not contact Hostinger.

Pull request workflows only build and validate; failed builds do not publish.
Publishing uses the job-scoped GitHub token, no Hostinger passwords or PATs.
It preserves prior production snapshots and does not force push. A superseded
main build is skipped. For recovery the ZIP from a previously successful
workflow is still available for manual upload; keep server-side keys outside
the deployment root. Do not roll back by pointing Hostinger at main.

## Storefront SEO (Step 7)

English and Arabic shop/product URLs are /shop, /shop/:slug, /ar/shop and
/ar/shop/:slug. Language is URL-driven on catalog routes; cart and checkout
remain client-only and non-indexable. The landing is unchanged.

Main-branch releases fetch the full published public catalog and both
localized detail projections before Angular prerendering. The server-only
snapshot supplies the initial HTML and the same slug list is used for the
packaged sitemap. Browser navigation loads live products/prices/stock; the
shop shell is deliberately re-rendered rather than hydrating stale catalog
state or shopper data. PR builds exercise an explicit fake fixture and produce
a clearly labeled test-preview artifact, never a production release.

The scheduled main build refreshes the snapshot daily. Use the existing
manual workflow after publication, removal or price/availability changes if
a quicker update is needed. A failed/inconsistent catalog fetch (including
an unexpectedly empty catalog) stops the build and leaves the previous
production branch intact. Public product HTML is a snapshot, so prices and
availability can become stale until the next successful deployment; checkout
uses live ERP validation. The PHP fallback checks missing valid product slugs
against the live public API: 404 for confirmed missing, 200 noindex CSR for a
newly published listing, 503 for temporary API failure. A removed product
with an older generated HTML file continues serving that snapshot until the
next refresh; the live browser request detects removal. Verify the PHP
fallback and real HTTP status on Hostinger after deployment.

Structured data is based only on the published catalog's visible product
name, images, descriptions and retail price/availability; multiple SKUs
use AggregateOffer, no invented identifiers/reviews/shipping. Merchant
listing eligibility and live freshness need separate validation.
