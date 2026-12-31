# Arena — pitch-level experience

The premium shop homepage now uses a full-width stadium scene. A fixed
85 cm-high perspective camera looks down a 68 x 105 m football pitch.
The field lines and stadium terraces are projected from 3D world coordinates
onto a decorative Canvas 2D surface, with procedural turf and floodlights.
The scene is rendered on initial layout/resizes, not in an animation loop.
Canvas resolution is capped at 1800 x 1050; the CSS perspective plane stays
available when Canvas is unavailable. No WebGL, external art, or dependencies.

The heading, advisor and collection link are HTML controls layered over the
scene, and the real KORA product photos are clickable presentation-size
billboards with shadows and the existing hover/focus roll. They are **not**
3D ball meshes or a true 360 degree turntable. The original viewer remains
available; genuine rotation needs original multi-angle media assets.

The layout is responsive and RTL-aware. The lineup, category filters, product
spotlight and full collection remain in DOM order; keyboard, touch and
reduced-motion behavior are retained. The public landing page and classic
shop, APIs, cart/checkout, SEO and rollout switch remain unchanged.

Review /shop-preview and /ar/shop-preview on desktop and a real mobile device.
The browser suite uses synthetic catalog fixtures to verify the canvas and
full-bleed layout and retest the entire purchase and customer support flows.
