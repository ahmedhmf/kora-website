# S13 — Customer support

The client-only /support page offers English and Arabic (RTL) support requests,
ticket history for signed-in customers, public replies, and email-verified guest
conversations. Access it from the storefront footer, account page and order
tracking page. The landing page is unchanged. Choose a related order and return
from an account's owned records or optionally link a currently tracked guest order.
Warranty/manufacturing defect is a support category for manual triage; existing
S11 return evidence/photo features remain separate.

Deploy the corresponding Kora World S13 change first. The backend flag defaults
off; fallback to shop@korafc.com when unavailable. The static support-link.html/js
bridge clears the fragment before routing to /support, does not load analytics,
temporarily transfers the private token through session storage, and never puts
credentials into query strings. Confirm the guest email from the page; reopen the
original link after reload/closing the tab. Account support uses cookie credentials
only on the account API; guests use an Authorization bearer header only on the
support API. No ticket content in transfer cache or sitemap. Production testing:
open /support directly, verify the email link, sign in/out, submit and reply to a
ticket, confirm staff notes remain private, test account and guest order linkage,
verify EN/AR and mobile layout. Brevo delivery and mobile browser QA are not covered
by local unit/build tests.
