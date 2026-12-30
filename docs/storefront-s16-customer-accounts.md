# S16 — Customer accounts

The /account client-only route contains English/Arabic registration, verification,
sign-in, password reset, profile, saved Egypt delivery addresses, order history and
return cases. The storefront header shows Account only if the backend enables it.
The landing page and guest checkout remain unchanged. Checkout offers explicit
profile/address autofill; the original checkout quote and stock verification still apply.

Deploy with the corresponding Kora World S16 PR. The backend feature flag is disabled
until both applications are ready. Account API requests exclusively use a credentialed
HttpOnly customer cookie; public product/checkout APIs remain credential-free.
The account-link HTML/JS bridge consumes the private email fragment without analytics,
clears the fragment, and redirects to /account. The single-use token is held briefly
in tab session storage, removed on account-page load, never included in an API URL.
Account pages are noindex and not in the sitemap. Test on the production-domain
pair HTTPS korafc.com / world.korafc.com, including Safari/mobile, English/Arabic,
registration, password reset, order linking, saved-address selection, and guest flow.
Open a guest order email in the same tab, then go to Account and link the current
order. Matching email alone cannot migrate an order. If automatic link fails after
signed-in checkout, use the manual link action while the private credential is valid.
