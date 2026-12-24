# S8 storefront promotions
A backend capability enables a separate promotional code input on checkout.
The existing referral link and code still work. Applying either clears the
other and an eligible automatic offer may be selected when no code is entered.
Real pricing happens in KORA World, not the browser; the cart remains a
provisional product subtotal until shipping and promotions are quoted.
Checkout displays the selected code or automatic offer, merchandise discount,
free shipping if awarded, and final total in EN/AR. The quote is revalidated
immediately before submit and exact amounts and promotion revision are checked
again transactionally. If an offer is no longer available, remove it or request
a fresh quote; no stale total is submitted.
Deploy with the S8 KORA World migration first, then website, then enable the
backend flag. See world/docs/storefront-s8-promotions.md for test procedure.
