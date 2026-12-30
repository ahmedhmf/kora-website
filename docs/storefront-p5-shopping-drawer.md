# P5 — Premium mini-cart and quick shopping

P5 adds no routes, backend endpoints, new cart store, or checkout logic.
It is confined to the Arena preview and premium product pages in EN and AR.
The classic catalog, cart and checkout remain available.

- Arena spotlight and collection cards offer **Quick shop**. The drawer loads
  real product detail, requires an explicit size/colour variant when there is
  more than one, disables unavailable variants and bounds the selected quantity
  by stock and the shared cart's limits.
- On successful addition (including premium PDP and merchandising bundles),
  the drawer displays the existing shared cart. The cart header opens it
  without changing route. Items can be increased, decreased or removed.
- The drawer checks the public product API for each distinct cart listing
  (up to three concurrent requests); closes cancel pending work. It uses
  the existing cart-validation helper, localized display data and preserves
  last-seen prices so changes must still be reviewed in the classic cart.
- Subtotal is an estimate based on verified lines only; it is withheld when
  any line cannot be verified or exceeds stock. Final stock, shipping and
  promotions continue to be confirmed through cart/checkout. No stock is
  reserved by opening or adding to the cart.
- The native modal dialog provides keyboard focus trapping, Escape close,
  and restoration of the initiating control. Layout follows direction:
  right in English, left in Arabic, full width on small screens.

## Manual review after approved deployment

1. Open /shop-preview; choose Quick shop on a product with several variants.
   Check the variant placeholder, sold-out options, quantity limit and price.
2. Add a variant, edit quantities and remove the last item. Reopen the cart
   header and ensure the empty state is correct.
3. On premium product detail pages, test regular Add to cart and the mobile
   sticky button. Confirm the drawer opens after successful additions only.
4. Add a configured bundle or related product from a premium detail page.
   Verify the cart contains all the expected items.
5. Switch to Arabic and repeat. Check scrolling, focus, Escape and layout.
6. Review cart and checkout; confirm the same items appear in /cart and the
   existing verification and quote flow remains intact.
7. Test a reduced allocation, changed price, API error and retry. Confirm that
   no increased quantity is allowed against unverified stock and that a changed
   price is not silently accepted.
8. Check classic /shop and /ar/shop: no P5 drawer should appear.

The automated browser suite uses synthetic items and simulated orders only.
P8 remains the separate premium cart/checkout redesign.
