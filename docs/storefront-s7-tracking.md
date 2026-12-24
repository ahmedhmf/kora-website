# S7 — Customer delivery timeline
The order page renders a bilingual EN/AR timeline using verified ERP order
and shipment state. Recorded dates come from the API; skipped courier
milestones are not fabricated. Pending payment, expired or cancelled
orders, failures and returns have separate states. The order number alone
does not authenticate access. The existing email-link recovery page remains
unchanged and accepts the independently issued read-only links from S7.
The older API without shipment timestamps is supported without making up
dates. Deploy KORA World S7 before enabling the new email flag.
Test packing, dispatch, out-for-delivery, delivery, direct delivery,
failed delivery, return and cancellation on mobile and desktop in both
languages. Existing COD and guest recovery behavior must continue to work.
