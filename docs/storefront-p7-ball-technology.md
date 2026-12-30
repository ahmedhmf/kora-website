# P7 — Interactive ball technology (premium preview)

Routes: /shop-preview/:slug and /ar/shop-preview/:slug. No changes to the classic
store, cart, checkout, ERP, API, indexing, or deployment behavior.

The technology section uses the existing sanitized public specification values.
The outer material, foam/cushioning and bladder are selectable in a conceptual
exploded illustration; construction method is a separate selection with the
approved primary product photo (or product name if none). All published values
remain visible and readable. Missing/invalid specifications are omitted; the
section is absent if none are published. English and Arabic labels use the
existing public specification dictionary. The visual is explicitly not an exact
cross-section, to scale, or a representation of a verified layer count, material
color, shape or thickness. No new engineering or performance claims are added.

To enable for a product, publish its localized construction, outerMaterial,
foam and/or bladder specifications in KORA World. Product-specific cutaway
artwork can be added later with verified assets; this feature does not need
new media, 3D models, new packages or additional catalog requests.

Verification: unit tests cover selection, missing/duplicate/invalid specs,
Arabic, and product changes. Browser fixture checks exercise keyboard and
pointer selection, construction mode, mobile overflow, localization and classic
route isolation; fixture material values are synthetic.
