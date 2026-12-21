# SEO 13.7 — Product performance measurement

This extends the existing consent-gated GA4 tag (no other analytics service, no new cookies, no customer reviews). No event is emitted before opt-in or after withdrawal. The tag is only enabled on canonical production HTTPS with a configured measurement ID. No customer form text, address, email, phone, checkout token, raw location/query/referrer path, or order access link is sent. Public model slug is the stable item_id and item_name across both languages and all commerce events; item_variant is the numeric SKU. This is a reporting-ID cutover from the former numeric item_id: historical events keep their old IDs; do not compare the two periods by item ID without a SKU-to-model mapping. Category is included where the API supplies it, not guessed on checkout lines.

## Events
| Event | Meaning |
| --- | --- |
| page_view | Safe route path, site_language |
| view_item_list | Newly rendered catalog results, once per model per filter/locale while in shop; list ID and index; not viewport exposure |
| select_item | Catalog/comparison product link clicked |
| view_item | One model detail view per model/locale visit, not per size/color selection |
| compare_item | Selected/deselected or included in an opened comparison (product_model, comparison_action add/remove/open) |
| compare_products | Comparison opened, comparison_count |
| add_to_cart / remove_from_cart | Successful add, quantity change or removal; quantity represents delta |
| view_cart | Verified current cart displayed |
| begin_checkout | Checkout entered with cart snapshots; approximate merchandise value |
| add_shipping_info | Customer has valid delivery/contact details and accepts current quote; no address/region is sent |
| add_payment_info | Fresh quote verified and user initiates COD purchase, once per checkout page |
| checkout_issue | Sanitized quote/submit error category, including changed quote |
| purchase | Accepted confirmed COD or paid prepaid order; transaction ID deduplicates; order tracking refresh not tracked |

Prices are EGP, merchandise totals are tax-inclusive because the API does not expose a tax breakdown; shipping separate. GA4 purchase value is booked/accepted merchandise, NOT collected cash, net revenue or accounting profit. Cancellations, returns and cash settlement must be reconciled in KORA World. No artificial abandon event: funnel drop-off from begin_checkout to purchase is the abandonment measure; consent, blockers, device changes, and later recoveries limit coverage.

## Configure the property
Follow docs/seo-keywords-analytics.md for consent and enabling GA_MEASUREMENT_ID. Use the existing GA4 property, not a second tag. In GA4 Admin > Custom definitions create event-scoped dimensions: site_language, product_model, comparison_action, checkout_stage, error_code (dimension names can be friendly). Optionally add event-scoped custom metric comparison_count, unit Standard. The standard Item ID and Item variant dimensions are sufficient for product reports. Allow processing time for custom definitions; they are not retroactive.
Link the verified korafc.com Search Console property to the GA4 web stream in Admin > Product links > Search Console links. Publish the Search Console collection from Reports > Library if hidden. Search Console metrics are available by landing URL (not the model custom event parameter); filter /shop/ and /ar/shop/ product paths separately and group variant routes by parent model. Use Egypt country filter, compare 28-day periods. Official: https://support.google.com/analytics/answer/10737381

## Reports
1. Ecommerce purchases: Item ID, Item variant, items viewed, items added to cart, items purchased, item revenue. Use current deployment dates; group by model slug, not localized item names. Item category for impression/detail popularity. Item revenue is accepted tax-inclusive merchandise value; compare to settled ERP.
2. Free-form exploration for compare_item: rows product_model, columns comparison_action, values Event count; filter action=open for models included in comparisons. compare_products count reflects opening action, not successful API rendering.
3. Funnel exploration: view_item > add_to_cart > begin_checkout > add_shipping_info > add_payment_info > purchase (indirect steps, user-based). Checkout abandonment = 1 - users reaching purchase / users entering checkout within the configured exploration window. Product add-to-cart and purchase ratios: use distinct users per model and consistent window; item quantity ratios are not user conversion rates. A separate cart funnel can include view_cart; backtracking and repeated visits are expected.
4. Checkout issue report: filter checkout_issue, break down checkout_stage/error_code. Do not equate errors to abandonment.
5. Language comparison: break down by site_language, not browser language. For organic acquisition use session default channel group Organic Search, product landing pages; Search Console clicks/impressions/CTR and ranking provide complementary evidence.
6. QA: consent decline/revoke, English/Arabic, catalog pagination/filter, compare open/close, variant change, add/remove/cart refresh, checkout quote changes, confirmed/recovered COD and tracking refresh. Use test data; never place live orders just to test. No production GA property was accessed or changed by this PR.
