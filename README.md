# KORA Website

An Angular single-page site for KORA match balls and handballs. The seven full-screen sections share the same scroll-snap navigation and reveal animations.

## Sections

Each section lives in `src/app/features/landing/sections/`:

1. `hero-section` — Match Balls hero
2. `dna-section` — Performance With Purpose
3. `identity-section` — Culture, Performance, Expression
4. `footballs-section` — Football product features
5. `handball-section` — More Than a Game
6. `handball-balls-section` — Handball product features
7. `footer-section` — Newsletter panel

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

The production sitemap is generated from the explicit released-page allowlist in
`tools/sitemap.mjs`. It includes the seven prerendered brand and legal pages;
the storefront, cart, checkout and order tracking are intentionally excluded
until their respective SEO/release steps are complete.

- `npm run seo:sitemap` regenerates `public/sitemap.xml` after allowlist changes.
- `npm run seo:check` checks the committed sitemap and robots directive.
- `npm run seo:test` runs the dependency-free sitemap tests.
- `npm run build` regenerates the sitemap before Angular builds the site.
- The Hostinger ZIP workflow checks that the packaged sitemap, robots.txt and
  each listed prerendered HTML page are present before packaging.

After uploading the reviewed ZIP to Hostinger, verify that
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

After uploading the reviewed ZIP (including `.htaccess`), verify in production:

- HTTP and www requests permanently redirect to `https://korafc.com` preserving path/query.
- `/about` returns HTTP 200; `/about/` and `/about/index.html` redirect to `/about`.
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

## Newsletter

The footer validates the email field and privacy checkbox, but **does not submit or store addresses** yet. Connect a subscription provider before enabling real signups.
