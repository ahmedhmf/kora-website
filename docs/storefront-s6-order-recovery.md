# S6 — Order confirmation and email recovery

Deploy this website release before enabling the KORA World email worker.
The Hostinger publisher includes track-order.html and track-order.js. This
standalone page uses a restrictive CSP, no-referrer and noindex, no analytics
or third-party scripts. It reads a private fragment, removes it from the
address bar, saves a temporary session handoff and redirects to /order.
No recovery credential is sent as a URL query parameter.

Test an actual newly created COD order with a controlled inbox after the ERP
release and Brevo configuration. Open the unrewritten email link in a new
private window; verify order summary, status, locale, RTL layout, no personal
contact or address fields, no payment action, and no purchase analytics event.
Reopen an invalid or expired link, and test a pending checkout separately.
Order placement without an email must continue to work normally. Never place
real customer tracking links in screenshots, analytics, support tickets or logs.

See KORA World docs/storefront-s6-order-confirmation-recovery.md for backend
configuration, delivery controls and caveats.
