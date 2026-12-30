# P6 — Find Your Ball

The advisor appears only on the parallel Arena preview (/shop-preview and
/ar/shop-preview). It is a bilingual modal wizard; it adds no routes, ERP
fields, third-party model, or checkout logic.

1. Choose football or handball. Only this public catalog is queried, on demand.
2. Select recommended use and playing surface from exact **published** localized
   specification values. Both are optional. Missing information is disclosed;
   it is not guessed from product titles, cost, or marketing claims.
3. Choose an available ball size and optional maximum per-ball EGP budget
   (tax included, shipping excluded; Arabic-Indic digits supported).
4. See matching listings, lowest eligible variant price first. Each displayed
   product has at least one verified in-stock variant satisfying all selections.
   The price and size/colour refer to the same SKU. The advisor does not infer a
   size from age or make unverified suitability claims. If nothing matches,
   change the answers; no out-of-stock or over-budget substitute is suggested.

Product details link to the premium PDP. **Shop this option** opens P5 Quick Shop
with the explicitly chosen SKU. The detail is fetched again: a changed price
is flagged, an unavailable recommendation is not silently replaced, and cart
addition still requires the shopper's confirmation and existing stock rules.

## Data and limits
- Existing read-only public API, 12 listings per page, max four pages and 24
  in-stock listings, max three concurrent detail requests. Repeating cursors
  are bounded. Closing or changing sport cancels outstanding requests.
- Incomplete scans or failed details are labelled; results are based only on
  checked data. The advisor is intended for KORA's small current catalog,
  not a complete large-catalog search. No customer data is collected.
- The ERP's playingSurface and intendedUse fields are plain localized text.
  Exact normalized values (not fuzzy text interpretation) are the choices;
  publishing consistent EN/AR specifications improves matching.

## Manual review after approved deployment
- Open Find your ball from both preview languages on desktop and mobile.
- Choose each sport and verify available playing use/surface choices against
  published product details; check missing-data and partial-catalog messages.
- Select a size and low budget to see no match, then increase the budget.
  Verify the suggested SKU, price, variant, and available stock.
- Open Quick Shop from a result; verify the exact SKU is preselected only when
  still available. If a price changes, verify the live price and warning.
- Confirm back, restart, Escape, focus restoration, and that no items are added
  until explicit Add to cart. Check classic store and checkout remain intact.

The browser test uses synthetic products/specifications, not real orders.
